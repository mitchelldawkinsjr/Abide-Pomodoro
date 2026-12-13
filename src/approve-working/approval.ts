import type { WorkingBrandApproval } from './types.ts'

/**
 * The owner-approved working brand record for M0.
 *
 * Source of truth for the working product name, initial visual direction, and
 * V1 MVP boundary. Feature streams consume this module instead of re-stating
 * brand or scope decisions in their own code.
 *
 * Approving this record does **not** finalize public branding. The
 * `publicBranding.finalized` flag stays `false` until a separate owner
 * sign-off covers the final logo, trademark, marketing site, and store
 * listing.
 */
export const WORKING_BRAND_APPROVAL = {
  schemaVersion: 1,
  status: 'approved',
  approval: {
    approvedBy: '@mitchelldawkinsjr',
    approvedAt: '2026-12-13',
    approvedVia: 'SEOS M0 milestone brief (hub issue #1, work thread #9)',
    recordedBy: 'SEOS workstream H',
  },
  publicBranding: {
    finalized: false,
    finalizationRequires: 'separate-owner-signoff',
    note:
      'This record approves working branding only. The final logo, trademark, ' +
      'marketing site, and store listing require a separate owner sign-off ' +
      'after this gate.',
  },
  decisions: {
    workingName: {
      id: 'working-name',
      name: 'Abide',
      tagline: 'Focus with purpose. Rest in His presence.',
      usage:
        'Temporary product name for the app shell, PWA manifest, code, and ' +
        'internal documentation until public branding is finalized.',
      rationale:
        'Short, calm, and rooted in John 15. It matches the existing app shell ' +
        'and avoids promising a final trademark before the public-branding gate.',
    },
    visualDirection: {
      id: 'visual-direction',
      title: 'Quiet nature',
      summary:
        'A calm, nature-inspired interface: warm cream surfaces, forest and ' +
        'moss text, sage borders, and a single muted-gold accent for earned ' +
        'progress. Interface chrome stays quiet so Scripture, breathing, and ' +
        'artwork carry the emotional weight.',
      palette: [
        {
          token: '--color-abide-forest',
          hex: '#2d4a3e',
          role: 'Primary brand color, headings, and PWA theme color.',
        },
        {
          token: '--color-abide-moss',
          hex: '#4a6b5c',
          role: 'Secondary text, links, and supportive accents.',
        },
        {
          token: '--color-abide-sage',
          hex: '#8faa9b',
          role: 'Borders, dividers, and quiet decorative surfaces.',
        },
        {
          token: '--color-abide-mist',
          hex: '#e8efe9',
          role: 'Soft raised surfaces and subtle background washes.',
        },
        {
          token: '--color-abide-cream',
          hex: '#f7f5f0',
          role: 'Page background and PWA background color.',
        },
        {
          token: '--color-abide-gold',
          hex: '#c4a574',
          role: 'Single celebratory accent for earned artwork progress.',
        },
        {
          token: '--color-abide-ink',
          hex: '#1a2420',
          role: 'Primary body text and high-contrast controls.',
        },
      ],
      typography: [
        {
          token: '--font-abide-serif',
          role: 'Display and headings; quiet, literary, and unhurried.',
        },
        {
          token: '--font-abide-sans',
          role: 'Body copy, labels, timer digits, and controls.',
        },
      ],
      shape: {
        radiusToken: '--radius-abide',
        shadowToken: '--shadow-abide-soft',
      },
      motion: {
        principle:
          'Functional transitions between 150 and 300 milliseconds with an ' +
          'ease-out curve. No looping decorative motion during focus.',
        reducedMotion:
          'Honor prefers-reduced-motion by removing non-essential transforms, ' +
          'fades, and breathing-style scaling while keeping state changes clear.',
      },
      imagery:
        'Original vector nature artwork only. No stock photography, third-party ' +
        'illustration, or generated imagery in V1.',
      accessibility: [
        'Body text meets WCAG 2.1 AA contrast (4.5:1); large text and graphics meet 3:1.',
        'Every control is keyboard reachable with a visible focus ring.',
        'Tap targets are at least 44 by 44 CSS pixels on touch layouts.',
        'Status is never conveyed by color alone; labels and text accompany color.',
        'Motion, sound, and wake lock are optional and can be turned off.',
      ],
    },
    mvpScope: {
      id: 'mvp-scope',
      inScope: [
        {
          id: 'timer',
          label: 'Idle, ready, focus, short-break, long-break, and paused timer with deadline recovery.',
          milestone: 'M1',
        },
        {
          id: 'tasks',
          label: 'Lightweight task list with one active task and focus-session counts.',
          milestone: 'M1',
        },
        {
          id: 'scripture',
          label: 'Offline World English Bible passages at focus start and breaks.',
          milestone: 'M2',
        },
        {
          id: 'breathing',
          label: 'Four-by-four box breathing synced to the break timer.',
          milestone: 'M2',
        },
        {
          id: 'artwork',
          label: 'Progressive original artwork revealed by completed focus sessions.',
          milestone: 'M2',
        },
        {
          id: 'settings',
          label: 'Durations, sound, breathing, artwork choice, and wake-lock preferences.',
          milestone: 'M3',
        },
        {
          id: 'persistence',
          label: 'Local-only versioned persistence with atomic completion and recovery.',
          milestone: 'M0',
        },
        {
          id: 'offline-install',
          label: 'Installable PWA shell with offline use and an update banner.',
          milestone: 'M3',
        },
        {
          id: 'responsive-shell',
          label: 'Responsive, accessible app shell built on shared design tokens.',
          milestone: 'M0',
        },
      ],
      outOfScope: [
        {
          id: 'accounts-sync',
          label: 'Accounts, authentication, and cloud sync across devices.',
          milestone: 'post-v1',
        },
        {
          id: 'backend-service',
          label: 'Servers, APIs, databases, and server-side processing.',
          milestone: 'post-v1',
        },
        {
          id: 'analytics',
          label: 'Analytics, advertising, and third-party tracking.',
          milestone: 'post-v1',
        },
        {
          id: 'os-notifications',
          label: 'Reliable OS-level alarms while the app is closed or suspended.',
          milestone: 'post-v1',
        },
        {
          id: 'social-sharing',
          label: 'Social profiles, sharing feeds, and community features.',
          milestone: 'post-v1',
        },
        {
          id: 'extra-translations',
          label: 'Additional Bible translations, languages, and localization.',
          milestone: 'post-v1',
        },
        {
          id: 'public-brand-assets',
          label: 'Final logo, trademark, marketing site, store listing, and public brand launch.',
          milestone: 'post-v1',
        },
      ],
    },
  },
} as const satisfies WorkingBrandApproval
