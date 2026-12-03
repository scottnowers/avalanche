import { useEffect, useMemo, useState } from 'preact/hooks';

import { LEVEL_CAPTIONS, TRACKER_CATEGORY_LABELS, type Level } from '../../common/constants';
import { sendMessage, type TabState } from '../../common/messages';
import { loadLifetimeStats } from '../../common/settings';
import { CryoIris, Wordmark } from '../components/Icon';
import { LevelSelector } from '../components/Segmented';
import { applyTheme } from '../components/theme';
import { Toggle } from '../components/Toggle';

const CATEGORY_DOTS: Record<string, string> = {
  advertising: 'var(--portal-orange)',
  site_analytics: 'var(--portal-blue)',
  social_media: 'var(--amber)',
  essential: 'var(--green)',
};

function quipFor(blocked: number): string {
  if (blocked === 0) return 'This page is behaving. For now.';
  if (blocked > 25) return 'A REMARKABLE HARVEST. FOR SCIENCE.';
  return 'THEY WILL NOT BE MISSED.';
}

export function Popup() {
  const [tabId, setTabId] = useState<number | null>(null);
  const [state, setState] = useState<TabState | null>(null);
  const [lifetime, setLifetime] = useState(0);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [needsReload, setNeedsReload] = useState(false);

  const refresh = async (id: number) => {
    const next = await sendMessage<TabState>({ type: 'getTabState', tabId: id });
    setState(next);
    applyTheme(next.settings.theme);
  };

  useEffect(() => {
    void (async () => {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (tab?.id !== undefined) {
        setTabId(tab.id);
        await refresh(tab.id);
      }
      setLifetime((await loadLifetimeStats()).blocked);
    })();
  }, []);

  const version = useMemo(() => chrome.runtime.getManifest().version, []);

  if (state === null) {
    return <div class="popup" />;
  }

  const { hostname, settings } = state;
  const mutate = async (message: Parameters<typeof sendMessage>[0], reload = true) => {
    await sendMessage(message);
    if (reload) setNeedsReload(true);
    if (tabId !== null) await refresh(tabId);
  };

  const onLevelChange = (level: Level) => {
    if (!hostname) return;
    void mutate(
      level === settings.globalLevel
        ? { type: 'setSiteLevel', hostname, level: null }
        : { type: 'setSiteLevel', hostname, level },
    );
  };

  return (
    <div class="popup">
      <div class="popup-header">
        <Wordmark />
        <Toggle
          checked={settings.enabled}
          label="Containment field"
          onChange={(enabled) => void mutate({ type: 'setGlobalEnabled', enabled })}
        />
      </div>

      {hostname && (
        <div class="site-bar">
          <span class="hostname">{hostname}</span>
          {state.trusted ? (
            <span class="badge badge--neutral">TRUSTED</span>
          ) : state.restricted ? (
            <span class="badge badge--alert">RESTRICTED</span>
          ) : settings.enabled ? (
            <span class="badge badge--live">
              <span class="dot" style="background: var(--portal-blue)" />
              ACTIVE
            </span>
          ) : null}
        </div>
      )}

      {!settings.enabled ? (
        <div class="panel panel--dark offline-card">
          CONTAINMENT FIELD OFFLINE.
          <br />
          Every tracker on the internet thanks you.
        </div>
      ) : (
        <>
          <div class="panel">
            <div class="stat-hero">
              <div class="value">{state.blocked}</div>
              <div class="caption">Tracking attempts neutralized — this page</div>
              <div class="quip">{quipFor(state.blocked)}</div>
            </div>
          </div>

          <div class="panel">
            <div class="panel-header">Containment level</div>
            <div class="panel-body">
              <div class="level-scope">
                {state.siteOverride ? (
                  <>
                    <span class="badge badge--live">SITE OVERRIDE</span>
                    <button
                      class="reset"
                      onClick={() =>
                        hostname && void mutate({ type: 'setSiteLevel', hostname, level: null })
                      }
                    >
                      RESET
                    </button>
                  </>
                ) : (
                  <span class="badge badge--neutral">GLOBAL DEFAULT</span>
                )}
              </div>
              <LevelSelector value={state.effectiveLevel} onChange={onLevelChange} />
              <div class="level-caption">{LEVEL_CAPTIONS[state.effectiveLevel]}</div>
            </div>
          </div>

          <div class="panel">
            <div class="panel-header">Specimen manifest</div>
            <div class="manifest">
              {state.byCategory.length === 0 ? (
                <div class="empty">
                  <span class="title">No specimens detected</span>
                  Either this site is clean, or unusually clever.
                </div>
              ) : (
                state.byCategory.map((cat) => (
                  <div key={cat.category}>
                    <button
                      class="category-row"
                      onClick={() => setExpanded(expanded === cat.category ? null : cat.category)}
                      aria-expanded={expanded === cat.category}
                    >
                      <span
                        class="dot"
                        style={`background: ${CATEGORY_DOTS[cat.category] ?? 'var(--text-2)'}`}
                      />
                      {TRACKER_CATEGORY_LABELS[cat.category] ?? cat.category.toUpperCase()}
                      <span class="count">{cat.count}</span>
                      <span class="chev">{expanded === cat.category ? '▲' : '▼'}</span>
                    </button>
                    {expanded === cat.category && (
                      <div class="tracker-rows">
                        {cat.trackers.slice(0, 12).map((t) => (
                          <div class="tracker-row" key={t.domain}>
                            <span>{t.domain}</span>
                            {t.organization && <span class="org">{t.organization}</span>}
                            <span class="count">{t.count}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </>
      )}

      {needsReload && tabId !== null && (
        <div class="reload-strip">
          <span>PAGE RELOAD REQUIRED TO APPLY PROTOCOL.</span>
          <button
            onClick={() => {
              void chrome.tabs.reload(tabId);
              setNeedsReload(false);
            }}
          >
            RELOAD
          </button>
        </div>
      )}

      {hostname && (
        <div class="quick-actions">
          <button
            class={`btn btn--ghost ${state.trusted ? 'is-active-blue' : ''}`}
            onClick={() => void mutate({ type: 'setSiteTrust', hostname, trusted: !state.trusted })}
          >
            {state.trusted ? 'TRUSTED' : 'TRUST SITE'}
          </button>
          <button
            class={`btn btn--ghost ${state.restricted ? 'is-active-orange' : ''}`}
            onClick={() =>
              void mutate({
                type: 'setSiteRestrict',
                hostname,
                restricted: !state.restricted,
              })
            }
          >
            {state.restricted ? 'RESTRICTED' : 'RESTRICT SITE'}
          </button>
          <button
            class="btn btn--ghost"
            onClick={() => {
              if (tabId !== null) {
                void sendMessage({ type: 'startPicker', tabId });
                window.close();
              }
            }}
          >
            <CryoIris size={12} /> ELEMENT PICKER
          </button>
          <button class="btn btn--ghost" onClick={() => void chrome.runtime.openOptionsPage()}>
            CONTROL PANEL
          </button>
        </div>
      )}

      <div class="popup-footer">
        <span>
          LIFETIME: <span class="mono">{lifetime.toLocaleString()}</span> NEUTRALIZED
        </span>
        <span class="mono">v{version}</span>
      </div>
    </div>
  );
}
