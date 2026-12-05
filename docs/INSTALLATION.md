# Installing Abide

Abide is a **progressive web app (PWA)**. Install it once in a supported browser; offline use works after the first successful load while online.

## Desktop (Chrome, Edge, Brave)

1. Open the hosted Abide URL (or `npm run preview` locally after `npm run build`).
2. Look for the **Install** control in the browser address bar, or use Abide’s in-app install banner when it appears.
3. Confirm installation. Abide opens in its own window without browser chrome.

## Android (Chrome)

1. Open Abide in Chrome.
2. Tap **Install** in the in-app banner, or use the browser menu → **Install app** / **Add to Home screen**.
3. Launch Abide from your home screen.

## iOS / iPadOS (Safari)

1. Open Abide in **Safari** (install prompts from other browsers are limited on iOS).
2. Tap the **Share** button.
3. Choose **Add to Home Screen**, then **Add**.

## Offline use

After one online visit, the service worker caches the application shell and static assets. Timer state, tasks, and settings remain in **local storage on your device** only.

## Local development

```bash
npm ci
npm run dev
```

Production-like install testing:

```bash
npm run build
npm run preview
```

Serve over `http://127.0.0.1` or HTTPS for service worker registration.