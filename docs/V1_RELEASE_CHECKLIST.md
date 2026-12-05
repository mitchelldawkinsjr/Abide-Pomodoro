# V1 release checklist (owner)

Complete before authorizing public launch.

## Product

- [ ] Complete a full focus → break → Scripture journey in production build
- [ ] Install on primary devices (see `docs/DEVICE_TESTING.md`)
- [ ] Review `artifacts/issue-24/` responsive screenshots
- [ ] Accept known limitations in `docs/BROWSER_LIMITATIONS.md`

## Legal / attribution

- [ ] `docs/SCRIPTURE.md` — WEB attribution acceptable
- [ ] `docs/ARTWORK.md` — artwork credits acceptable
- [ ] `docs/PRIVACY.md` — privacy statement acceptable for your deployment

## Engineering

- [ ] CI green on release commit (`main` or release branch)
- [ ] `npm run test:e2e` passed on release artifact
- [ ] Bundle check passed (`scripts/check-bundle.mjs`)
- [ ] Hosting: HTTPS, security headers (`public/_headers`, `vercel.json`, or `netlify.toml`)
- [ ] Preview artifact or staging URL reviewed

## Sign-off

- [ ] **Owner authorizes V1 public release** (date: __________)

Abide agents do not merge release PRs or flip production traffic; this checklist is the human gate for issue #24.