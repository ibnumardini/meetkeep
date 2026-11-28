import './style.css';

export default defineContentScript({
  matches: ['https://meet.google.com/*'],
  runAt: 'document_idle',
  main() {
    const TIMER_ID = 'meetkeep-timer';
    const SEPARATOR_ID = 'meetkeep-separator';
    const TARGET_ID = 'browser-extension-start-buttons';
    const POLL_INTERVAL_MS = 500;
    const TICK_INTERVAL_MS = 1000;

    const LEAVE_TITLE_PATTERNS = [
      /you('ve| have)? left the meeting/i,
      /you('ve| have)? ended the meeting for everyone/i,
      /your host ended the meeting for everyone/i,
      /anda (telah )?(keluar dari|meninggalkan) rapat/i,
      /anda (telah )?mengakhiri rapat untuk semua peserta/i,
      /penyelenggara mengakhiri rapat untuk semua orang/i,
    ];

    const UNIT_LABELS = {
      id: { h: 'j', m: 'mnt', s: 'dtk' },
      en: { h: 'h', m: 'm', s: 's' },
    };

    const AFTER_LABELS = { id: 'setelah', en: 'after' };
    const DEFAULT_LABEL = 'MK';
    const SESSION_KEY = 'meetkeep_session';

    const MIC_ON_PATTERN = /\b(turn off microphone|nonaktifkan mikrofon|matikan mikrofon)\b/i;
    const MIC_OFF_PATTERN = /\b(turn on microphone|aktifkan mikrofon|nyalakan mikrofon)\b/i;
    const CAM_ON_PATTERN = /\b(turn off camera|nonaktifkan kamera|matikan kamera)\b/i;
    const CAM_OFF_PATTERN = /\b(turn on camera|aktifkan kamera|nyalakan kamera)\b/i;
    const MEDIA_CLICK_COOLDOWN_MS = 450;

    function loadSessionStart(path: string): number | null {
      try {
        const raw = sessionStorage.getItem(SESSION_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw) as { path?: string; startTime?: number };
        if (parsed.path === path && typeof parsed.startTime === 'number') {
          return parsed.startTime;
        }
      } catch {}
      return null;
    }

    function saveSessionStart(path: string, time: number) {
      try {
        sessionStorage.setItem(SESSION_KEY, JSON.stringify({ path, startTime: time }));
      } catch {}
    }

    let currentPath = location.pathname;
    let startTime: number | null = loadSessionStart(currentPath);
    let elapsedAtLeave: number | null = null;
    let tickInterval: ReturnType<typeof setInterval> | null = null;
    let pollInterval: ReturnType<typeof setInterval> | null = null;
    let observer: MutationObserver | null = null;
    let customLabel = DEFAULT_LABEL;
    let isEnabled = true;
    let disableCamera = false;
    let autoMute = false;
    let appliedCameraForPhase = false;
    let appliedMuteForPhase = false;
    let inMeetingPhase = false;
    let lastCameraClickAt = 0;
    let lastMuteClickAt = 0;

    function findToggleByPattern(pattern: RegExp): HTMLElement | null {
      const candidates = document.querySelectorAll<HTMLElement>(
        '[aria-label], [data-tooltip]'
      );
      for (const el of candidates) {
        const text = `${el.getAttribute('aria-label') || ''} ${el.getAttribute('data-tooltip') || ''}`;
        if (pattern.test(text)) {
          return el;
        }
      }
      return null;
    }

    function applyMediaPreferences() {
      if (!isEnabled) return;

      const isNowInMeeting = Boolean(document.getElementById(TARGET_ID));
      if (isNowInMeeting !== inMeetingPhase) {
        inMeetingPhase = isNowInMeeting;
        appliedCameraForPhase = false;
        appliedMuteForPhase = false;
      }

      const now = Date.now();

      if (disableCamera && !appliedCameraForPhase) {
        if (findToggleByPattern(CAM_OFF_PATTERN)) {
          appliedCameraForPhase = true;
        } else if (now - lastCameraClickAt >= MEDIA_CLICK_COOLDOWN_MS) {
          const camOnBtn = findToggleByPattern(CAM_ON_PATTERN);
          if (camOnBtn) {
            lastCameraClickAt = now;
            camOnBtn.click();
          }
        }
      }

      if (autoMute && !appliedMuteForPhase) {
        if (findToggleByPattern(MIC_OFF_PATTERN)) {
          appliedMuteForPhase = true;
        } else if (now - lastMuteClickAt >= MEDIA_CLICK_COOLDOWN_MS) {
          const micOnBtn = findToggleByPattern(MIC_ON_PATTERN);
          if (micOnBtn) {
            lastMuteClickAt = now;
            micOnBtn.click();
          }
        }
      }
    }

    chrome.storage.onChanged.addListener((changes: Record<string, chrome.storage.StorageChange>) => {
      if (changes.customLabel) {
        customLabel = (changes.customLabel.newValue as string) || DEFAULT_LABEL;
        const label = document.querySelector(`#${TIMER_ID} .meetkeep-label`);
        if (label && !label.classList.contains('meetkeep-label--hover')) {
          label.textContent = customLabel;
        }
      }
      if (changes.disableCamera) {
        disableCamera = changes.disableCamera.newValue === true;
        if (disableCamera) {
          appliedCameraForPhase = false;
          applyMediaPreferences();
        }
      }
      if (changes.autoMute) {
        autoMute = changes.autoMute.newValue === true;
        if (autoMute) {
          appliedMuteForPhase = false;
          applyMediaPreferences();
        }
      }
      if (changes.enabled) {
        isEnabled = changes.enabled.newValue !== false;
        if (!isEnabled) {
          removeTimer();
          if (pollInterval) {
            clearInterval(pollInterval);
            pollInterval = null;
          }
        } else {
          appliedCameraForPhase = false;
          appliedMuteForPhase = false;
          applyMediaPreferences();
          if (!tryInject()) {
            startPolling();
          } else {
            startObserver();
          }
        }
      }
    });

    function formatElapsed(ms: number) {
      const totalSeconds = Math.floor(ms / 1000);
      const hh = String(Math.floor(totalSeconds / 3600)).padStart(2, '0');
      const mm = String(Math.floor((totalSeconds % 3600) / 60)).padStart(2, '0');
      const ss = String(totalSeconds % 60).padStart(2, '0');
      return `${hh}:${mm}:${ss}`;
    }

    function formatElapsedWords(ms: number, lang: 'id' | 'en') {
      const totalSeconds = Math.floor(ms / 1000);
      const hours = Math.floor(totalSeconds / 3600);
      const minutes = Math.floor((totalSeconds % 3600) / 60);
      const seconds = totalSeconds % 60;
      const unit = UNIT_LABELS[lang];

      if (hours > 0) return `${hours}${unit.h} ${minutes}${unit.m} ${seconds}${unit.s}`;
      if (minutes > 0) return `${minutes}${unit.m} ${seconds}${unit.s}`;
      return `${seconds}${unit.s}`;
    }

    function detectLang(): 'id' | 'en' | null {
      const lang = (document.documentElement.lang || navigator.language || '').toLowerCase();
      if (lang.startsWith('id')) return 'id';
      if (lang.startsWith('en')) return 'en';
      return null;
    }

    function isLeaveTitle(text: string) {
      return LEAVE_TITLE_PATTERNS.some((re) => re.test(text));
    }

    function appendDurationToLeaveTitle() {
      const h1 = document.querySelector('h1') as HTMLElement | null;
      if (!h1) return;
      if (!isLeaveTitle(h1.textContent || '')) return;

      if (elapsedAtLeave == null) {
        const activeStart = startTime ?? loadSessionStart(location.pathname);
        elapsedAtLeave = activeStart ? Date.now() - activeStart : 0;
      }
      removeTimer();

      if (!isEnabled || h1.dataset.meetkeepTagged) return;

      const lang = detectLang();
      const suffix = lang
        ? `${AFTER_LABELS[lang]} ${formatElapsedWords(elapsedAtLeave, lang)}`
        : `(${formatElapsed(elapsedAtLeave)})`;
      h1.textContent = `${h1.textContent} ${suffix}`;
      h1.dataset.meetkeepTagged = '1';
    }

    function hasExtraChildren() {
      const target = document.getElementById(TARGET_ID);
      if (!target) return false;
      const parent = target.parentElement;
      if (!parent) return false;
      return parent.childElementCount > 2;
    }

    function buildSeparator() {
      const sep = document.createElement('div');
      sep.id = SEPARATOR_ID;
      sep.setAttribute('role', 'separator');
      sep.className = 'meetkeep-separator';
      return sep;
    }

    function updateSeparator() {
      const timer = document.getElementById(TIMER_ID);
      if (!timer) return;

      const existing = document.getElementById(SEPARATOR_ID);
      if (hasExtraChildren()) {
        if (!existing) {
          timer.after(buildSeparator());
        }
      } else {
        if (existing) existing.remove();
      }
    }

    function tick() {
      const el = document.getElementById(TIMER_ID);
      if (!el) return;
      const display = el.querySelector('.meetkeep-display');
      if (display) {
        display.textContent = formatElapsed(Date.now() - startTime!);
      }
      updateSeparator();
    }

    function buildTimerElement() {
      const wrapper = document.createElement('div');
      wrapper.id = TIMER_ID;
      wrapper.setAttribute('role', 'timer');
      wrapper.setAttribute('aria-live', 'off');

      const label = document.createElement('span');
      label.className = 'meetkeep-label';
      label.textContent = customLabel;
      label.style.cursor = 'pointer';
      label.addEventListener('mouseenter', () => {
        label.textContent = 'RESET';
        label.classList.add('meetkeep-label--hover');
      });
      label.addEventListener('mouseleave', () => {
        label.textContent = customLabel;
        label.classList.remove('meetkeep-label--hover');
      });
      label.addEventListener('click', () => {
        startTime = Date.now();
        saveSessionStart(location.pathname, startTime);
        tick();
      });

      const display = document.createElement('span');
      display.className = 'meetkeep-display';
      display.textContent = startTime ? formatElapsed(Date.now() - startTime) : '00:00:00';

      wrapper.appendChild(label);
      wrapper.appendChild(display);
      return wrapper;
    }

    function isStillOnPrejoinScreen() {
      const target = document.getElementById(TARGET_ID);
      if (!target) return false;
      const h1 = document.querySelector('h1');
      if (h1 && isLeaveTitle(h1.textContent || '')) return false;
      return true;
    }

    function injectTimer(target: HTMLElement) {
      if (!isEnabled) return;
      if (document.getElementById(TIMER_ID)) return;
      if (document.getElementById('meetkeep-pending-inject')) return;

      const marker = document.createElement('meta');
      marker.id = 'meetkeep-pending-inject';
      document.head.appendChild(marker);

      setTimeout(() => {
        marker.remove();

        if (!isEnabled) return;
        if (document.getElementById(TIMER_ID)) return;
        if (!isStillOnPrejoinScreen()) return;

        if (startTime === null) {
          startTime = loadSessionStart(location.pathname);
        }
        const isNewSession = startTime === null;
        if (isNewSession) {
          startTime = Date.now();
          saveSessionStart(location.pathname, startTime);
        }
        elapsedAtLeave = null;

        const timer = buildTimerElement();
        target.prepend(timer);

        tick();
        if (!tickInterval) {
          tickInterval = setInterval(tick, TICK_INTERVAL_MS);
        }

        if (isNewSession) {
          chrome.runtime.sendMessage({ type: 'meetkeep_ping' }).catch(() => {});
        }
      }, 300);
    }

    function removeTimer() {
      const el = document.getElementById(TIMER_ID);
      if (el) el.remove();
      const sep = document.getElementById(SEPARATOR_ID);
      if (sep) sep.remove();

      if (tickInterval) {
        clearInterval(tickInterval);
        tickInterval = null;
      }
    }

    function tryInject() {
      const target = document.getElementById(TARGET_ID);
      if (target) {
        injectTimer(target);
        return true;
      }
      return false;
    }

    function startObserver() {
      if (observer) return;

      observer = new MutationObserver(() => {
        applyMediaPreferences();
        const target = document.getElementById(TARGET_ID);
        if (target && !document.getElementById(TIMER_ID)) {
          injectTimer(target);
        }
        updateSeparator();
        appendDurationToLeaveTitle();
      });

      observer.observe(document.body, {
        childList: true,
        subtree: true,
      });
    }

    function startPolling() {
      if (pollInterval) return;

      pollInterval = setInterval(() => {
        applyMediaPreferences();
        appendDurationToLeaveTitle();
        if (tryInject()) {
          clearInterval(pollInterval!);
          pollInterval = null;
          startObserver();
        }
      }, POLL_INTERVAL_MS);
    }

    function handleNavigation() {
      if (location.pathname !== currentPath) {
        currentPath = location.pathname;
        startTime = loadSessionStart(currentPath);
        elapsedAtLeave = null;
        appliedCameraForPhase = false;
        appliedMuteForPhase = false;
        inMeetingPhase = false;
      }
      removeTimer();
      if (isEnabled) startPolling();
    }

    const _pushState = history.pushState.bind(history);
    history.pushState = (...args: Parameters<typeof history.pushState>) => {
      _pushState(...args);
      handleNavigation();
    };

    const _replaceState = history.replaceState.bind(history);
    history.replaceState = (...args: Parameters<typeof history.replaceState>) => {
      _replaceState(...args);
      handleNavigation();
    };

    window.addEventListener('popstate', handleNavigation);

    chrome.storage.local
      .get<{
        customLabel?: string;
        enabled?: boolean;
        disableCamera?: boolean;
        autoMute?: boolean;
      }>(['customLabel', 'enabled', 'disableCamera', 'autoMute'])
      .then(({
        customLabel: stored,
        enabled: storedEnabled,
        disableCamera: storedDisableCamera,
        autoMute: storedAutoMute,
      }) => {
        if (stored) customLabel = stored;
        isEnabled = storedEnabled !== false;
        disableCamera = storedDisableCamera === true;
        autoMute = storedAutoMute === true;
        if (!isEnabled) return;
        applyMediaPreferences();
        if (!tryInject()) {
          startPolling();
        } else {
          startObserver();
        }
      });
  },
});
