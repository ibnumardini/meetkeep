# Changelog

All notable changes to this project are documented in this file.

## [1.5.0] - 2026-11-28

### Added

- Media Controls section with **Disable camera** and **Auto-mute** toggles to automatically turn off the camera and microphone when joining a Google Meet call.
- **General** and **Setting** tabs in the extension popup with collapsible accordion sections (`Timer` expanded by default, `Media Controls` collapsed by default) and persistent expand/collapse state.

### Changed

- Moved `Extension status` and `Send ping analytics` toggles into the **Setting** tab and tightened popup width and padding.

## [1.4.1] - 2026-11-24

### Added

- Live ticking timer simulation in the popup preview pill.

### Changed

- Refreshed extension icons from a vector SVG master with a dark rounded tile and a 12 o'clock `+` enhancer mark.
- Updated the popup header toggle to an inline-label `ON`/`OFF` switch and moved Website and Trakteer/Ko-fi support badge into the footer.
- Changed the Meet timer `RESET` hover label color from yellow to the green brand accent (`#4ADE80`).
- Added soft tactile depth to popup and docs cards.

## [1.4.0] - 2026-11-23

### Added

- Extension ON/OFF toggle button in the popup header with a paused state modal that disables and re-enables the timer live in Google Meet.
- Support button in the popup header and docs site that routes Indonesian users to Trakteer and international users to Ko-fi.
- Live timer preview pill, inline character counter (`max 6` / `N left`), and version badge in the popup.

### Changed

- Redesigned the extension popup and docs website with a card-based editorial layout and Manrope / Chivo typography.
- Updated extension manifest title to "MeetKeep - Google Meet Timer & Enhancer".
- Removed `#browser-extension-start-buttons` right margin automatically when `#meetkeep-separator` is present.

### Fixed

- Timer no longer resets to `00:00:00` when changing popup settings, reconnecting after a connection drop, or reloading the tab during an active meeting.
- Eliminated initial toggle blink when opening the extension popup by loading saved storage state before mount.

## [1.3.5] - 2026-10-23

### Added

- Added leave-title patterns for "Your host ended the meeting for everyone" and "Penyelenggara mengakhiri rapat untuk semua orang".
- Added a daily Cloudflare Worker scheduler that tracks the Chrome Web Store user count in Google Analytics as `extension_installed`.

## [1.3.4] - 2026-07-27

### Added

- Header link to the MeetKeep website.
- Footer with copyright and a link to the privacy policy.

### Changed

- Moved the "Why?" privacy explainer link from the analytics toggle row into the new footer.

## [1.3.3] - 2026-07-24

### Fixed

- Removed the unused `activeTab` permission; the extension only ever uses `storage`.

## [1.3.2] - 2026-07-23

### Fixed

- Background script used `chrome.*` APIs directly, which aren't reliably defined in Firefox's background context, crashing on load and silently breaking the popup for Firefox users. Switched to the cross-browser `browser.*` API.

## [1.3.1] - 2026-07-19

### Fixed

- Firefox manifest missing required `browser_specific_settings.gecko.data_collection_permissions` key, blocking submission.

## [1.3.0] - 2026-07-19

### Added

- Firefox support: extension now builds for both Chrome and Firefox from the same codebase.

### Changed

- Rewrote the extension build on [WXT](https://wxt.dev), replacing the hand-rolled Bun build scripts.
- Popup rebuilt with React (previously vanilla JS/HTML).

## [1.2.3] - 2026-07-18

### Changed

- Popup copy for analytics toggle updated ("Send ping analytics") and "Why?" link now points to the privacy policy page instead of the docs data-collection anchor.

## [1.2.2] - 2026-07-04

### Fixed

- Duration always showing "after 0s" on the leave screen after confirming "Leave call".

## [1.2.1] - 2026-07-04

### Changed

- Analytics now routed through a Cloudflare Worker proxy instead of calling Google Analytics directly, GA measurement ID and API secret no longer shipped in the extension bundle.

## [1.2.0] - 2026-07-03

### Added

- Anonymous daily usage ping to Google Analytics (Measurement Protocol) so we can tell if the extension is actually used, no personal data or meeting content sent. **Enabled by default, disable it anytime from the extension popup if you don't want it.**
- Extension popup with a toggle to opt out of anonymous usage pings.
- Custom timer label setting in the popup, replacing the default "MK" text on the Meet timer widget.

## [1.1.2]

### Added

- Leave-title pattern for "you've ended the meeting for everyone" (EN and ID).

### Removed

- Inline ternary for the "after"/"setelah" label, replaced by `AFTER_LABELS` constant.

## [1.1.1] - 2026-07-02

### Fixed

- Duration no longer missing from the leave screen title when Google Meet shows "You've left the meeting" (previously only matched "You left the meeting" without the apostrophe).

## [1.1.0] - 2026-07-02

### Added

- Meeting duration now appended to the "You left the meeting" title (e.g. "You left the meeting after 5m 32s").
- Duration format adapts to elapsed time: seconds only, minutes + seconds, or hours + minutes + seconds.
- Indonesian language support: shows "... setelah 5m 32s" using j/mnt/dtk units when Meet UI is in Bahasa Indonesia.
- Falls back to (hh:mm:ss) format for languages other than English/Indonesian.

## [1.0.2] - 2026-06-16

### Added

- Timer now displays full hh:mm:ss format (previously mm:ss).
- Separator line appears between timer and toolbar elements when additional items are present.
- Hover "MK" label to preview "RESET" text with yellow highlight, click to reset timer to 00:00:00.

### Removed

- Removed static separator that was always visible.
