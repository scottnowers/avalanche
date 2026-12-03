import { useEffect, useState } from 'preact/hooks';

import {
  CATEGORY_IDS,
  CATEGORY_TITLES,
  LEVEL_CAPTIONS,
  LEVEL_LABELS,
  TRACKER_CATEGORY_LABELS,
  type Level,
} from '../../common/constants';
import { sendMessage } from '../../common/messages';
import {
  loadCustomCosmetics,
  loadLifetimeStats,
  loadSettings,
  loadSitePolicies,
  saveSettings,
  type CustomCosmetics,
  type LifetimeStats,
  type Settings,
  type SitePolicies,
} from '../../common/settings';
import { sanitizeImport } from '../../common/validate';
import { Wordmark } from '../components/Icon';
import { LevelSelector } from '../components/Segmented';
import { applyTheme } from '../components/theme';
import { Toggle } from '../components/Toggle';

type Section = 'dashboard' | 'lists' | 'sites' | 'filters' | 'settings';

const SECTIONS: { id: Section; title: string }[] = [
  { id: 'dashboard', title: 'DASHBOARD' },
  { id: 'lists', title: 'FILTER LISTS' },
  { id: 'sites', title: 'SITE RULES' },
  { id: 'filters', title: 'MY FILTERS' },
  { id: 'settings', title: 'SETTINGS' },
];

interface ListsLock {
  fetchedAt: string;
  sources: Record<string, { url: string; sha256: string; bytes: number }>;
  rulesets: Record<string, { rules: number; regexRules: number; errors: number }>;
  engines: Record<string, { cosmeticFilters: number; bytes: number }>;
}

export function Options() {
  const [section, setSection] = useState<Section>('dashboard');
  const [settings, setSettings] = useState<Settings | null>(null);
  const [policies, setPolicies] = useState<SitePolicies | null>(null);
  const [custom, setCustom] = useState<CustomCosmetics>({});
  const [lifetime, setLifetime] = useState<LifetimeStats | null>(null);
  const [lock, setLock] = useState<ListsLock | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const reload = async () => {
    const [s, p, c, l] = await Promise.all([
      loadSettings(),
      loadSitePolicies(),
      loadCustomCosmetics(),
      loadLifetimeStats(),
    ]);
    setSettings(s);
    setPolicies(p);
    setCustom(c);
    setLifetime(l);
    applyTheme(s.theme);
  };

  useEffect(() => {
    void reload();
    void fetch(chrome.runtime.getURL('lists.lock.json'))
      .then((r) => r.json())
      .then(setLock)
      .catch(() => {});
  }, []);

  if (!settings || !policies || !lifetime) return <div class="options" />;

  const updateSettings = async (patch: Partial<Settings>) => {
    const next = { ...settings, ...patch };
    await saveSettings(next);
    setSettings(next);
    if (patch.theme) applyTheme(patch.theme);
  };

  return (
    <div class="options">
      <aside class="rail">
        <div class="brand">
          <Wordmark iconSize={22} />
        </div>
        <nav>
          {SECTIONS.map((s) => (
            <button
              key={s.id}
              class={section === s.id ? 'active' : ''}
              onClick={() => setSection(s.id)}
            >
              {s.title}
            </button>
          ))}
        </nav>
        <div class="rail-footer">
          Avalanche Containment Systems
          <br />
          Classification: for science-adjacent purposes
          <br />v{chrome.runtime.getManifest().version}
        </div>
      </aside>

      <main class="content">
        {notice && (
          <div class="banner banner--info">
            <div>{notice}</div>
          </div>
        )}

        {section === 'dashboard' && <Dashboard lifetime={lifetime} settings={settings} />}
        {section === 'lists' && <FilterLists settings={settings} lock={lock} onReload={reload} />}
        {section === 'sites' && (
          <SiteRules policies={policies} settings={settings} onReload={reload} />
        )}
        {section === 'filters' && <MyFilters custom={custom} onReload={reload} />}
        {section === 'settings' && (
          <SettingsSection
            settings={settings}
            policies={policies}
            custom={custom}
            updateSettings={updateSettings}
            onReload={reload}
            setNotice={setNotice}
          />
        )}
      </main>
    </div>
  );
}

// ---- dashboard -------------------------------------------------------------

function Dashboard({ lifetime, settings }: { lifetime: LifetimeStats; settings: Settings }) {
  const topOrg = Object.entries(lifetime.byOrganization).sort((a, b) => b[1] - a[1])[0];
  const categories = Object.entries(lifetime.byCategory).sort((a, b) => b[1] - a[1]);
  return (
    <>
      <h2 class="h2">Enrichment statistics</h2>
      <div class="stat-grid">
        <div class="panel stat-card">
          <span class="label">Lifetime neutralized</span>
          <span class="value">{lifetime.blocked.toLocaleString()}</span>
        </div>
        <div class="panel stat-card">
          <span class="label">Top offender</span>
          <span class="value small">{topOrg ? topOrg[0] : '—'}</span>
        </div>
        <div class="panel stat-card">
          <span class="label">Active protocol</span>
          <span class="value small">{LEVEL_LABELS[settings.globalLevel]}</span>
        </div>
        <div class="panel stat-card">
          <span class="label">Recording since</span>
          <span class="value small">{new Date(lifetime.since).toISOString().slice(0, 10)}</span>
        </div>
      </div>
      <div class="panel">
        <div class="panel-header">By category</div>
        {categories.length === 0 ? (
          <div class="empty">
            <span class="title">No data recorded</span>
            Testing has not yet commenced.
          </div>
        ) : (
          <table class="table">
            <thead>
              <tr>
                <th>Category</th>
                <th style="text-align: right">Blocked</th>
              </tr>
            </thead>
            <tbody>
              {categories.map(([cat, count]) => (
                <tr key={cat}>
                  <td>{TRACKER_CATEGORY_LABELS[cat] ?? cat.toUpperCase()}</td>
                  <td class="mono-cell" style="text-align: right">
                    {count.toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}

// ---- filter lists ----------------------------------------------------------

function FilterLists({
  settings,
  lock,
  onReload,
}: {
  settings: Settings;
  lock: ListsLock | null;
  onReload: () => Promise<void>;
}) {
  const [updating, setUpdating] = useState(false);
  const [updateResult, setUpdateResult] = useState<string | null>(null);

  const updateNow = async () => {
    setUpdating(true);
    setUpdateResult(null);
    try {
      const result = await sendMessage<{ updated: string[]; failed: string[] }>({
        type: 'runUpdateNow',
      });
      setUpdateResult(
        result.failed.length === 0
          ? `EVALUATION COMPLETE — ${result.updated.length} cosmetic engines are current. Your diligence has been noted.`
          : `PARTIAL UPDATE — failed: ${result.failed.join(', ')}. This was not supposed to happen.`,
      );
    } catch {
      setUpdateResult('SYSTEM ERROR — Update could not be performed.');
    } finally {
      setUpdating(false);
    }
  };

  return (
    <>
      <h2 class="h2">Filter lists</h2>
      <div class="banner banner--info">
        <div>
          <strong>Advisory</strong>
          Network rulesets are compiled at build time — run{' '}
          <span class="mono">make update-lists</span> and reload the extension to refresh them.
          Cosmetic filters also self-update daily at runtime.
          {lock && <> Last compiled: {new Date(lock.fetchedAt).toLocaleString()}.</>}
        </div>
        <button class="btn btn--secondary" disabled={updating} onClick={() => void updateNow()}>
          {updating ? 'UPDATING…' : 'UPDATE COSMETICS NOW'}
        </button>
      </div>
      {updateResult && (
        <div class="banner banner--info">
          <div>{updateResult}</div>
        </div>
      )}
      <div class="panel">
        {CATEGORY_IDS.map((id) => {
          const report = lock?.rulesets[id];
          const engine = lock?.engines[id];
          return (
            <div class="list-row" key={id}>
              <Toggle
                checked={settings.categories[id]}
                label={CATEGORY_TITLES[id]}
                onChange={(enabled) =>
                  void sendMessage({ type: 'setCategoryEnabled', category: id, enabled }).then(
                    onReload,
                  )
                }
              />
              <span class="name">{CATEGORY_TITLES[id]}</span>
              <span class="meta">
                {report ? `${report.rules.toLocaleString()} RULES` : ''}
                {engine ? ` · ${engine.cosmeticFilters.toLocaleString()} COSMETIC` : ''}
              </span>
            </div>
          );
        })}
      </div>
    </>
  );
}

// ---- site rules ------------------------------------------------------------

function SiteRules({
  policies,
  settings,
  onReload,
}: {
  policies: SitePolicies;
  settings: Settings;
  onReload: () => Promise<void>;
}) {
  const [newHost, setNewHost] = useState('');
  const [newKind, setNewKind] = useState<'trusted' | 'restricted'>('trusted');

  const trusted = Object.entries(policies.trusted);
  const restricted = Object.entries(policies.restricted);
  const overrides = Object.entries(policies.siteLevels);

  const addSite = async () => {
    const hostname = newHost
      .trim()
      .toLowerCase()
      .replace(/^www\./, '');
    if (!hostname) return;
    if (newKind === 'trusted') {
      await sendMessage({ type: 'setSiteTrust', hostname, trusted: true });
    } else {
      await sendMessage({ type: 'setSiteRestrict', hostname, restricted: true });
    }
    setNewHost('');
    await onReload();
  };

  return (
    <>
      <h2 class="h2">Site rules</h2>

      <div class="panel">
        <div class="panel-header">Add site rule</div>
        <div class="add-form">
          <input
            class="input"
            placeholder="example.com"
            value={newHost}
            onInput={(e) => setNewHost((e.target as HTMLInputElement).value)}
            onKeyDown={(e) => e.key === 'Enter' && void addSite()}
          />
          <select
            class="input"
            value={newKind}
            onChange={(e) =>
              setNewKind((e.target as HTMLSelectElement).value as 'trusted' | 'restricted')
            }
          >
            <option value="trusted">TRUST</option>
            <option value="restricted">RESTRICT</option>
          </select>
          <button class="btn btn--secondary" onClick={() => void addSite()}>
            Add
          </button>
        </div>
      </div>

      <SiteTable
        title="Trusted sites (containment bypassed)"
        rows={trusted}
        empty="No sites are trusted. All sites are being treated with equal suspicion."
        onRemove={(hostname) =>
          void sendMessage({ type: 'setSiteTrust', hostname, trusted: false }).then(onReload)
        }
      />
      <SiteTable
        title="Restricted sites (full containment)"
        rows={restricted}
        empty="No sites are restricted. None of them have had it coming. Yet."
        onRemove={(hostname) =>
          void sendMessage({ type: 'setSiteRestrict', hostname, restricted: false }).then(onReload)
        }
      />

      <div class="panel">
        <div class="panel-header">Per-site level overrides</div>
        {overrides.length === 0 ? (
          <div class="empty">
            <span class="title">No overrides on record</span>
            The global protocol ({LEVEL_LABELS[settings.globalLevel]}) applies everywhere.
          </div>
        ) : (
          <table class="table">
            <thead>
              <tr>
                <th>Hostname</th>
                <th>Level</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {overrides.map(([hostname, level]) => (
                <tr key={hostname}>
                  <td class="mono-cell">{hostname}</td>
                  <td>{LEVEL_LABELS[level]}</td>
                  <td style="text-align: right">
                    <button
                      class="danger-link"
                      onClick={() =>
                        void sendMessage({ type: 'setSiteLevel', hostname, level: null }).then(
                          onReload,
                        )
                      }
                    >
                      REVOKE
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}

function SiteTable({
  title,
  rows,
  empty,
  onRemove,
}: {
  title: string;
  rows: [string, { addedAt: number }][];
  empty: string;
  onRemove: (hostname: string) => void;
}) {
  return (
    <div class="panel">
      <div class="panel-header">{title}</div>
      {rows.length === 0 ? (
        <div class="empty">{empty}</div>
      ) : (
        <table class="table">
          <thead>
            <tr>
              <th>Hostname</th>
              <th>Added</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.map(([hostname, entry]) => (
              <tr key={hostname}>
                <td class="mono-cell">{hostname}</td>
                <td class="mono-cell">{new Date(entry.addedAt).toISOString().slice(0, 10)}</td>
                <td style="text-align: right">
                  <button class="danger-link" onClick={() => onRemove(hostname)}>
                    REVOKE
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

// ---- my filters ------------------------------------------------------------

function MyFilters({
  custom,
  onReload,
}: {
  custom: CustomCosmetics;
  onReload: () => Promise<void>;
}) {
  const rows = Object.entries(custom).flatMap(([hostname, rules]) =>
    rules.map((r) => ({ hostname, ...r })),
  );
  return (
    <>
      <h2 class="h2">My filters</h2>
      <p class="section-note">
        Cosmetic rules created with the element picker. Delete releases the specimen; it may return.
      </p>
      <div class="panel">
        {rows.length === 0 ? (
          <div class="empty">
            <span class="title">No custom filters</span>
            The element picker awaits your instructions.
          </div>
        ) : (
          <table class="table">
            <thead>
              <tr>
                <th>Site</th>
                <th>Selector</th>
                <th>Created</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={`${row.hostname}::${row.selector}`}>
                  <td class="mono-cell">{row.hostname}</td>
                  <td class="mono-cell" style="max-width: 380px; overflow-wrap: anywhere">
                    {row.selector}
                  </td>
                  <td class="mono-cell">{new Date(row.createdAt).toISOString().slice(0, 10)}</td>
                  <td style="text-align: right">
                    <button
                      class="danger-link"
                      onClick={() =>
                        void sendMessage({
                          type: 'removeCustomCosmetic',
                          hostname: row.hostname,
                          selector: row.selector,
                        }).then(onReload)
                      }
                    >
                      DELETE
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}

// ---- settings --------------------------------------------------------------

function SettingsSection({
  settings,
  policies,
  custom,
  updateSettings,
  onReload,
  setNotice,
}: {
  settings: Settings;
  policies: SitePolicies;
  custom: CustomCosmetics;
  updateSettings: (patch: Partial<Settings>) => Promise<void>;
  onReload: () => Promise<void>;
  setNotice: (n: string | null) => void;
}) {
  const exportSettings = () => {
    const payload = JSON.stringify({ settings, policies, custom }, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'avalanche-settings.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const importSettings = async (file: File) => {
    try {
      const imported = sanitizeImport(JSON.parse(await file.text()));
      if (imported === null) throw new Error('not a settings file');
      // The service worker rebuilds DNR state from storage on change.
      await chrome.storage.local.set(imported);
      await onReload();
      setNotice('SETTINGS RESTORED — Calibration complete, test subject.');
    } catch {
      setNotice('IMPORT REJECTED — This file is not what it claims to be. We checked.');
    }
  };

  return (
    <>
      <h2 class="h2">Settings</h2>
      <div class="panel">
        <div class="form-row">
          <div class="info">
            <div class="name">DEFAULT CONTAINMENT LEVEL</div>
            <div class="desc">{LEVEL_CAPTIONS[settings.globalLevel]}</div>
          </div>
          <div style="width: 320px">
            <LevelSelector
              value={settings.globalLevel}
              onChange={(level: Level) =>
                void sendMessage({ type: 'setGlobalLevel', level }).then(onReload)
              }
            />
          </div>
        </div>
        <div class="form-row">
          <div class="info">
            <div class="name">STANDARD MODE / GLADOS MODE</div>
            <div class="desc">The Enrichment Center at night.</div>
          </div>
          <Toggle
            checked={settings.theme === 'glados'}
            label="GLaDOS mode"
            onChange={(on) => void updateSettings({ theme: on ? 'glados' : 'standard' })}
          />
        </div>
        <div class="form-row">
          <div class="info">
            <div class="name">TALLY DISPLAY</div>
            <div class="desc">Blocked-request count on the toolbar icon.</div>
          </div>
          <Toggle
            checked={settings.badgeEnabled}
            label="Badge counter"
            onChange={(on) => void updateSettings({ badgeEnabled: on })}
          />
        </div>
        <div class="form-row">
          <div class="info">
            <div class="name">RECORD KEEPING</div>
            <div class="desc">Local statistics collection. Nothing leaves this machine.</div>
          </div>
          <Toggle
            checked={settings.statsEnabled}
            label="Statistics"
            onChange={(on) => void updateSettings({ statsEnabled: on })}
          />
        </div>
        <div class="form-row">
          <div class="info">
            <div class="name">SETTINGS TRANSFER</div>
            <div class="desc">Export or restore configuration as JSON.</div>
          </div>
          <button class="btn btn--ghost" onClick={exportSettings}>
            EXPORT
          </button>
          <label class="btn btn--ghost">
            IMPORT
            <input
              type="file"
              accept="application/json"
              style="display: none"
              onChange={(e) => {
                const file = (e.target as HTMLInputElement).files?.[0];
                if (file) void importSettings(file);
              }}
            />
          </label>
        </div>
      </div>

      <h2 class="h2">About</h2>
      <div class="panel">
        <div class="form-row">
          <div class="info">
            <div class="name">LICENSING</div>
            <div class="desc">
              Avalanche is free software under GPL-3.0-or-later, for non-commercial use. Filter
              lists and tracker data belong to their authors and keep their own licenses. See
              THIRD_PARTY_NOTICES.md in the source repository.
            </div>
          </div>
        </div>
        <div class="form-row">
          <div class="info">
            <div class="name">DISCLAIMER</div>
            <div class="desc">
              Unofficial fan work. Not affiliated with, sponsored by, or endorsed by Valve
              Corporation. Portal, Aperture Science and GLaDOS are trademarks of Valve Corporation.
              No test subjects were consulted.
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
