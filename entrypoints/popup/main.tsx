import React from 'react';
import ReactDOM from 'react-dom/client';
import App, { DEFAULT_EXPANDED_SECTIONS, DEFAULT_LABEL, ExpandedSections } from './App';

async function mount() {
  let initialEnabled = true;
  let initialAnalytics = true;
  let initialLabel = DEFAULT_LABEL;
  let initialDisableCamera = false;
  let initialAutoMute = false;
  let initialExpandedSections: ExpandedSections = DEFAULT_EXPANDED_SECTIONS;
  let initialError: string | null = null;

  try {
    const {
      enabled,
      analyticsEnabled,
      customLabel,
      disableCamera,
      autoMute,
      expandedSections,
    } = await browser.storage.local.get([
      'enabled',
      'analyticsEnabled',
      'customLabel',
      'disableCamera',
      'autoMute',
      'expandedSections',
    ]);
    initialEnabled = enabled !== false;
    initialAnalytics = analyticsEnabled !== false;
    initialLabel = (customLabel as string) || DEFAULT_LABEL;
    initialDisableCamera = disableCamera === true;
    initialAutoMute = autoMute === true;
    if (expandedSections && typeof expandedSections === 'object') {
      initialExpandedSections = {
        ...DEFAULT_EXPANDED_SECTIONS,
        ...(expandedSections as Partial<ExpandedSections>),
      };
    }
  } catch {
    initialError = 'Could not load saved settings.';
  }

  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <App
        initialEnabled={initialEnabled}
        initialAnalytics={initialAnalytics}
        initialLabel={initialLabel}
        initialDisableCamera={initialDisableCamera}
        initialAutoMute={initialAutoMute}
        initialExpandedSections={initialExpandedSections}
        initialError={initialError}
      />
    </React.StrictMode>
  );
}

mount();
