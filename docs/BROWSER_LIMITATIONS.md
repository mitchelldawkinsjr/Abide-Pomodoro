# Browser limitations

Abide relies on modern web APIs. Behavior varies by platform.

## Notifications and alarms

- **Transition chimes** use Web Audio after a user gesture. Browsers may block audio until you interact with the page.
- **OS-level alarms** while Abide is **closed or fully suspended** are unreliable in a browser PWA. Do not depend on Abide to wake the device when the app is not running.
- If the tab is **backgrounded** but still loaded, the timer uses deadline-based reconciliation when you return; elapsed time is applied on visibility and reload.

## Screen wake lock

Optional wake lock (settings) keeps the screen on during focus or break when supported. It is released when the phase ends, when you disable the setting, or when the browser revokes the lock.

## Fullscreen

Immersive mode uses the Fullscreen API when available. Unsupported environments use a **viewport-filling fallback** with the same controls.

## Service worker updates

When a new version is deployed, Abide shows an update banner. Applying the update reloads the app; **active timer sessions are reconciled from persisted state** after reload.

## iOS / Safari

- Install via **Safari → Share → Add to Home Screen**.
- Standalone display mode is supported; some APIs (install prompt, wake lock) may be limited compared to Chromium.

## Multi-tab use

Only one timer state is stored in `localStorage`. Multiple tabs stay in sync via the `storage` event, but **avoid running two active sessions in parallel** in different tabs.