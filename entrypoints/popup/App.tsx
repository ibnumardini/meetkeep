import { useEffect, useRef, useState } from 'react';

export const DEFAULT_LABEL = 'MK';
export type SectionKey = 'timer' | 'media';
export type ExpandedSections = Record<SectionKey, boolean>;
export const DEFAULT_EXPANDED_SECTIONS: ExpandedSections = {
  timer: true,
  media: false,
};
const MAX_LABEL_LENGTH = 6;
const TRAKTEER_URL = 'https://trakteer.id/ibnumardini/tip';
const KOFI_URL = 'https://ko-fi.com/ibnumardini';
const ID_TIMEZONES = new Set(['Asia/Jakarta', 'Asia/Makassar', 'Asia/Jayapura', 'Asia/Pontianak']);

function isIndonesianUser() {
  const langs = navigator.languages?.length ? navigator.languages : [navigator.language || ''];
  if (langs.some((l) => l.toLowerCase().startsWith('id'))) return true;
  try {
    return ID_TIMEZONES.has(Intl.DateTimeFormat().resolvedOptions().timeZone);
  } catch {
    return false;
  }
}

function formatPreviewTime(totalSeconds: number) {
  const hh = String(Math.floor(totalSeconds / 3600)).padStart(2, '0');
  const mm = String(Math.floor((totalSeconds % 3600) / 60)).padStart(2, '0');
  const ss = String(totalSeconds % 60).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

type TabKey = 'general' | 'setting';

type AppProps = {
  initialEnabled?: boolean;
  initialAnalytics?: boolean;
  initialLabel?: string;
  initialDisableCamera?: boolean;
  initialAutoMute?: boolean;
  initialExpandedSections?: ExpandedSections;
  initialError?: string | null;
};

export default function App({
  initialEnabled = true,
  initialAnalytics = true,
  initialLabel = DEFAULT_LABEL,
  initialDisableCamera = false,
  initialAutoMute = false,
  initialExpandedSections = DEFAULT_EXPANDED_SECTIONS,
  initialError = null,
}: AppProps) {
  const [activeTab, setActiveTab] = useState<TabKey>('general');
  const [enabled, setEnabled] = useState(initialEnabled);
  const [analyticsEnabled, setAnalyticsEnabled] = useState(initialAnalytics);
  const [label, setLabel] = useState(initialLabel);
  const [disableCamera, setDisableCamera] = useState(initialDisableCamera);
  const [autoMute, setAutoMute] = useState(initialAutoMute);
  const [expandedSections, setExpandedSections] = useState<ExpandedSections>(
    initialExpandedSections
  );
  const [error, setError] = useState<string | null>(initialError);
  const [previewSeconds, setPreviewSeconds] = useState(0);
  const turnOnBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const id = setInterval(() => {
      setPreviewSeconds((s) => s + 1);
    }, 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!enabled) {
      turnOnBtnRef.current?.focus();
    }
  }, [enabled]);

  function setExtensionEnabled(next: boolean) {
    setEnabled(next);
    setError(null);
    browser.storage.local.set({ enabled: next }).catch(() => {
      setError('Could not save extension state.');
    });
  }

  function handleToggleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const checked = e.target.checked;
    setAnalyticsEnabled(checked);
    setError(null);
    browser.storage.local.set({ analyticsEnabled: checked }).catch(() => {
      setError('Could not save analytics setting.');
    });
  }

  function handleDisableCameraChange(e: React.ChangeEvent<HTMLInputElement>) {
    const checked = e.target.checked;
    setDisableCamera(checked);
    setError(null);
    browser.storage.local.set({ disableCamera: checked }).catch(() => {
      setError('Could not save camera setting.');
    });
  }

  function handleAutoMuteChange(e: React.ChangeEvent<HTMLInputElement>) {
    const checked = e.target.checked;
    setAutoMute(checked);
    setError(null);
    browser.storage.local.set({ autoMute: checked }).catch(() => {
      setError('Could not save microphone setting.');
    });
  }

  function handleSectionToggle(key: SectionKey) {
    const next: ExpandedSections = {
      ...expandedSections,
      [key]: !expandedSections[key],
    };
    setExpandedSections(next);
    setError(null);
    browser.storage.local.set({ expandedSections: next }).catch(() => {
      setError('Could not save section state.');
    });
  }

  function handleLabelChange(e: React.ChangeEvent<HTMLInputElement>) {
    const raw = e.target.value.toUpperCase();
    setLabel(raw);
    setError(null);
    const stored = raw.trim() || DEFAULT_LABEL;
    browser.storage.local.set({ customLabel: stored }).catch(() => {
      setError('Could not save timer label.');
    });
  }

  function handleLabelBlur() {
    if (!label.trim()) {
      setLabel(DEFAULT_LABEL);
    }
  }

  const displayLabel = label.trim() || DEFAULT_LABEL;
  const remaining = MAX_LABEL_LENGTH - label.length;
  const counterText = label.length === 0 ? `max ${MAX_LABEL_LENGTH}` : `${remaining} left`;
  const isIndonesian = isIndonesianUser();
  const supportUrl = isIndonesian ? TRAKTEER_URL : KOFI_URL;
  const supportTitle = isIndonesian ? 'Traktir kopi di Trakteer' : 'Support on Ko-fi';
  const supportLabel = isIndonesian ? 'Trakteer' : 'Ko-fi';
  const version = browser.runtime.getManifest().version;

  return (
    <div className="popup">
      <div className="popup-body" inert={!enabled}>
        <header className="header">
          <div className="brand">
            <span className="brand-mark">
              <img src="/icon/48.png" alt="" width={30} height={30} />
            </span>
            <div className="brand-copy">
              <div className="brand-title-row">
                <h1>MeetKeep</h1>
                <span className="version-pill">v{version}</span>
              </div>
              <p className="brand-sub">Google Meet Timer &amp; Enhancer</p>
            </div>
          </div>
        </header>

      <div className="tabs" role="tablist" aria-label="Popup sections">
        <button
          type="button"
          role="tab"
          id="tab-general"
          aria-selected={activeTab === 'general'}
          aria-controls="panel-general"
          className={`tab${activeTab === 'general' ? ' tab--active' : ''}`}
          onClick={() => setActiveTab('general')}
        >
          General
        </button>
        <button
          type="button"
          role="tab"
          id="tab-setting"
          aria-selected={activeTab === 'setting'}
          aria-controls="panel-setting"
          className={`tab${activeTab === 'setting' ? ' tab--active' : ''}`}
          onClick={() => setActiveTab('setting')}
        >
          Setting
        </button>
      </div>

      <main className="content">
        {error && (
          <p className="status-error" role="alert">
            {error}
          </p>
        )}

        {activeTab === 'general' ? (
          <div
            id="panel-general"
            role="tabpanel"
            aria-labelledby="tab-general"
            className="tab-panel"
          >
            <section
              className={`card card--featured card--accordion${expandedSections.timer ? ' card--open' : ''}`}
              aria-labelledby="section-timer"
            >
              <button
                type="button"
                id="section-timer"
                className="accordion-header"
                aria-expanded={expandedSections.timer}
                aria-controls="section-body-timer"
                onClick={() => handleSectionToggle('timer')}
              >
                <span className="accordion-title">Timer</span>
                <div className="accordion-meta">
                  <div className="preview-pill" aria-hidden="true">
                    <span className="preview-label">{displayLabel}</span>
                    <span className="preview-time">{formatPreviewTime(previewSeconds)}</span>
                  </div>
                  <span className="accordion-chevron-box" aria-hidden="true">
                    <svg
                      className="accordion-chevron"
                      xmlns="http://www.w3.org/2000/svg"
                      width="13"
                      height="13"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <polyline points="6 9 12 15 18 9" />
                    </svg>
                  </span>
                </div>
              </button>

              {expandedSections.timer && (
                <div id="section-body-timer" className="accordion-body">
                  <label htmlFor="label-input" className="field-label">
                    Custom label beside Meet timer
                  </label>
                  <div className="input-wrap">
                    <input
                      type="text"
                      id="label-input"
                      className="label-input"
                      maxLength={MAX_LABEL_LENGTH}
                      placeholder={DEFAULT_LABEL}
                      value={label}
                      aria-describedby="label-counter"
                      onChange={handleLabelChange}
                      onBlur={handleLabelBlur}
                    />
                    <span
                      id="label-counter"
                      className={`input-counter${remaining === 0 ? ' input-counter--limit' : ''}`}
                      aria-live="polite"
                    >
                      {counterText}
                    </span>
                  </div>
                </div>
              )}
            </section>

            <section
              className={`card card--surface card--accordion${expandedSections.media ? ' card--open' : ''}`}
              aria-labelledby="section-media"
            >
              <button
                type="button"
                id="section-media"
                className="accordion-header"
                aria-expanded={expandedSections.media}
                aria-controls="section-body-media"
                onClick={() => handleSectionToggle('media')}
              >
                <span className="accordion-title">Media Controls</span>
                <div className="accordion-meta">
                  {(disableCamera || autoMute) && (
                    <span className="active-pill">
                      {[disableCamera && 'Cam', autoMute && 'Mic'].filter(Boolean).join(' · ')} off
                    </span>
                  )}
                  <span className="accordion-chevron-box" aria-hidden="true">
                    <svg
                      className="accordion-chevron"
                      xmlns="http://www.w3.org/2000/svg"
                      width="13"
                      height="13"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <polyline points="6 9 12 15 18 9" />
                    </svg>
                  </span>
                </div>
              </button>

              {expandedSections.media && (
                <div id="section-body-media" className="accordion-body accordion-body--divided">
                  <div className="setting-row">
                    <div className="setting-copy">
                      <label id="camera-heading" htmlFor="disable-camera-toggle" className="card-title">
                        Disable camera
                      </label>
                      <p className="card-desc">Turn off camera on join</p>
                    </div>
                    <label className="switch">
                      <input
                        type="checkbox"
                        id="disable-camera-toggle"
                        checked={disableCamera}
                        onChange={handleDisableCameraChange}
                      />
                      <span className="slider" aria-hidden="true" />
                    </label>
                  </div>

                  <div className="setting-divider" role="separator" />

                  <div className="setting-row">
                    <div className="setting-copy">
                      <label id="automute-heading" htmlFor="auto-mute-toggle" className="card-title">
                        Auto-mute
                      </label>
                      <p className="card-desc">Mute microphone on join</p>
                    </div>
                    <label className="switch">
                      <input
                        type="checkbox"
                        id="auto-mute-toggle"
                        checked={autoMute}
                        onChange={handleAutoMuteChange}
                      />
                      <span className="slider" aria-hidden="true" />
                    </label>
                  </div>
                </div>
              )}
            </section>
          </div>
        ) : (
          <div
            id="panel-setting"
            role="tabpanel"
            aria-labelledby="tab-setting"
            className="tab-panel"
          >
            <section className="card card--surface card--group" aria-label="Extension settings">
              <div className="setting-row">
                <div className="setting-copy">
                  <label id="power-heading" htmlFor="enabled-toggle" className="card-title">
                    Extension status
                  </label>
                  <p className="card-desc">Enable MeetKeep in Google Meet</p>
                </div>
                <label className="switch">
                  <input
                    type="checkbox"
                    id="enabled-toggle"
                    checked={enabled}
                    onChange={(e) => setExtensionEnabled(e.target.checked)}
                  />
                  <span className="slider" aria-hidden="true" />
                </label>
              </div>

              <div className="setting-divider" role="separator" />

              <div className="setting-row">
                <div className="setting-copy">
                  <label id="analytics-heading" htmlFor="analytics-toggle" className="card-title">
                    Send ping analytics
                  </label>
                  <p className="card-desc">Anonymous daily usage ping</p>
                </div>
                <label className="switch">
                  <input
                    type="checkbox"
                    id="analytics-toggle"
                    checked={analyticsEnabled}
                    onChange={handleToggleChange}
                  />
                  <span className="slider" aria-hidden="true" />
                </label>
              </div>
            </section>
          </div>
        )}
      </main>

        <footer className="footer">
          <div className="footer-meta">
            <span>© {new Date().getFullYear()}</span>
            <span className="footer-dot" aria-hidden="true">·</span>
            <a
              href="https://ibnumardini.github.io/meetkeep/"
              target="_blank"
              rel="noopener noreferrer"
              className="footer-link"
            >
              Website
            </a>
            <span className="footer-dot" aria-hidden="true">·</span>
            <a
              href="https://ibnumardini.github.io/meetkeep/privacy.html"
              target="_blank"
              rel="noopener noreferrer"
              className="footer-link"
            >
              Privacy
            </a>
          </div>
          <a
            href={supportUrl}
            target="_blank"
            rel="noopener noreferrer"
            title={supportTitle}
            className="footer-badge-support"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="12"
              height="12"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.3"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M17 8h1a4 4 0 1 1 0 8h-1" />
              <path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z" />
              <line x1="6" y1="2" x2="6" y2="4" />
              <line x1="10" y1="2" x2="10" y2="4" />
              <line x1="14" y1="2" x2="14" y2="4" />
            </svg>
            <span>{supportLabel}</span>
          </a>
        </footer>
      </div>

      {!enabled && (
        <div className="off-overlay" role="dialog" aria-modal="true" aria-labelledby="off-modal-title">
          <div className="off-modal">
            <h2 id="off-modal-title" className="off-modal-title">
              MeetKeep is off
            </h2>
            <button
              ref={turnOnBtnRef}
              type="button"
              className="btn-turn-on"
              onClick={() => setExtensionEnabled(true)}
            >
              Turn on
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
