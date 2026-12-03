/**
 * Service worker entry. MV3 rule: all event listeners are registered at top
 * level so they re-attach on every cold start.
 */
import type { Message } from '../common/messages';
import {
  loadCustomCosmetics,
  loadSettings,
  loadSitePolicies,
  saveCustomCosmetics,
  saveSettings,
  STORAGE_KEYS,
} from '../common/settings';
import { isPlainHostname, isPlainSelector } from '../common/validate';
import {
  bootstrapFrame,
  cosmeticsForSender,
  invalidateCustomEngine,
  resetEngines,
} from './cosmetic-service';
import { initUpdater, updateCosmeticEngines } from './updater';
import {
  reconcileDynamicRules,
  setCategoryEnabled,
  setSiteLevel,
  setSiteRestricted,
  setSiteTrusted,
  syncGlobalState,
} from './dnr-controller';
import { policyHostname, resolveEffectivePolicy } from './site-policy';
import { dropTab, getTabStats, initStats, markRestrictedBadge, resetTab } from './stats';

// ---- lifecycle ------------------------------------------------------------

chrome.runtime.onInstalled.addListener(() => {
  void syncGlobalState();
  void reconcileDynamicRules();
});
chrome.runtime.onStartup.addListener(() => {
  void syncGlobalState();
  void reconcileDynamicRules();
});

// ---- stats & updater ------------------------------------------------------

initStats();
initUpdater(resetEngines);

chrome.webNavigation.onCommitted.addListener(
  (details) => {
    if (details.frameId === 0) {
      resetTab(details.tabId, policyHostname(details.url));
      void (async () => {
        const [settings, policies] = await Promise.all([loadSettings(), loadSitePolicies()]);
        const policy = resolveEffectivePolicy(settings, policies, details.url);
        void markRestrictedBadge(details.tabId, policy.restricted);
      })();
    }
    bootstrapFrame(details);
  },
  { url: [{ urlPrefix: 'http://' }, { urlPrefix: 'https://' }] },
);

chrome.tabs.onRemoved.addListener((tabId) => {
  dropTab(tabId);
});

// ---- storage is the source of truth ---------------------------------------

// Stored state can change without a message (settings import, options page
// writing settings directly), so DNR state follows storage, not messages.
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return;
  if (changes[STORAGE_KEYS.customCosmetics]) invalidateCustomEngine();
  if (changes[STORAGE_KEYS.settings]) void syncGlobalState();
  if (changes[STORAGE_KEYS.sitePolicies]) void reconcileDynamicRules();
});

// ---- message router -------------------------------------------------------

async function handleMessage(
  message: Message,
  sender: chrome.runtime.MessageSender,
): Promise<unknown> {
  switch (message.type) {
    case 'getCosmetics':
      return cosmeticsForSender(sender, message);

    case 'pickerSave': {
      // Sent by the picker content script: a page may only add plain
      // element-hiding rules, and only for its own hostname.
      if (
        !isPlainSelector(message.selector) ||
        !isPlainHostname(message.hostname) ||
        policyHostname(sender.tab?.url ?? '') !== message.hostname.toLowerCase()
      ) {
        return { ok: false };
      }
      const custom = await loadCustomCosmetics();
      const rules = custom[message.hostname] ?? [];
      if (!rules.some((r) => r.selector === message.selector)) {
        rules.push({ selector: message.selector, createdAt: Date.now() });
        custom[message.hostname] = rules;
        await saveCustomCosmetics(custom);
      }
      return { ok: true };
    }

    case 'removeCustomCosmetic': {
      const custom = await loadCustomCosmetics();
      const rules = (custom[message.hostname] ?? []).filter((r) => r.selector !== message.selector);
      if (rules.length > 0) custom[message.hostname] = rules;
      else delete custom[message.hostname];
      await saveCustomCosmetics(custom);
      return { ok: true };
    }

    case 'getTabState': {
      const [tab, settings, policies, stats] = await Promise.all([
        chrome.tabs.get(message.tabId).catch(() => null),
        loadSettings(),
        loadSitePolicies(),
        getTabStats(message.tabId),
      ]);
      const url = tab?.url ?? null;
      const hostname = url ? policyHostname(url) : null;
      const policy = resolveEffectivePolicy(settings, policies, hostname);
      return {
        hostname,
        effectiveLevel: policy.level,
        siteOverride: policy.siteOverride,
        trusted: policy.trusted,
        restricted: policy.restricted,
        blocked: stats.blocked,
        byCategory: stats.byCategory,
        settings,
      };
    }

    case 'setSiteLevel': {
      await setSiteLevel(message.hostname, message.level);
      return { ok: true };
    }

    case 'setSiteTrust': {
      await setSiteTrusted(message.hostname, message.trusted);
      return { ok: true };
    }

    case 'setSiteRestrict': {
      await setSiteRestricted(message.hostname, message.restricted);
      return { ok: true };
    }

    case 'setGlobalEnabled': {
      const settings = await loadSettings();
      settings.enabled = message.enabled;
      await saveSettings(settings);
      await syncGlobalState();
      return { ok: true };
    }

    case 'setGlobalLevel': {
      const settings = await loadSettings();
      settings.globalLevel = message.level;
      await saveSettings(settings);
      return { ok: true };
    }

    case 'setCategoryEnabled': {
      await setCategoryEnabled(message.category, message.enabled);
      return { ok: true };
    }

    case 'runUpdateNow': {
      const result = await updateCosmeticEngines();
      resetEngines();
      return result;
    }

    case 'startPicker': {
      await chrome.scripting.executeScript({
        target: { tabId: message.tabId },
        files: ['content-picker.js'],
      });
      return { ok: true };
    }

    default:
      return undefined;
  }
}

/** Messages a content script may send. Everything else is extension-page only. */
const CONTENT_SCRIPT_MESSAGES: ReadonlySet<Message['type']> = new Set([
  'getCosmetics',
  'pickerSave',
]);

function fromExtensionPage(sender: chrome.runtime.MessageSender): boolean {
  return (
    sender.id === chrome.runtime.id && sender.url?.startsWith(chrome.runtime.getURL('')) === true
  );
}

chrome.runtime.onMessage.addListener((message: Message, sender, sendResponse) => {
  if (!CONTENT_SCRIPT_MESSAGES.has(message?.type) && !fromExtensionPage(sender)) {
    sendResponse(undefined);
    return false;
  }
  handleMessage(message, sender).then(sendResponse, (err) => {
    console.error('[avalanche] message handler failed', message, err);
    sendResponse(undefined);
  });
  return true;
});
