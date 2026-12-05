# Privacy

Abide V1 is designed to run **entirely on your device**.

## What we store

| Data | Where | Sent to servers? |
|------|--------|------------------|
| Pomodoro timer state | `localStorage` (`abide.appState`) | No |
| Tasks and settings | Same | No |
| Scripture passage selection | Same | No |
| Artwork progress | Same | No |

There are **no accounts**, **no analytics SDK**, and **no cloud sync** in V1.

## Network use

The hosted app is a static site. After install, Abide can run offline. Any network requests after caching are for loading updated static files (HTML, JS, CSS) when you choose to refresh or when a service worker update is applied.

## Scripture text

Passages are **bundled** in the application (World English Bible, public domain). Reading Scripture does not contact an external API.

## Your choices

You can clear all Abide data by removing site data / local storage for the app URL in your browser settings, or by uninstalling the PWA.

## Contact

For privacy questions about a deployment you operate, use the repository owner’s contact method listed on the project homepage.