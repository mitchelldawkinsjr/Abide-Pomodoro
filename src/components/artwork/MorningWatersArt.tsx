/** Original SVG — see src/assets/artwork/PROVENANCE.md */

export function MorningWatersArt({ visibleSegments }: { visibleSegments: number }) {
  const show = (n: number) => visibleSegments >= n
  return (
    <svg viewBox="0 0 320 240" className="h-full w-full" aria-hidden>
      <rect width="320" height="240" fill="#e8efe6" />
      {show(1) && (
        <g data-segment="1">
          <rect x="0" y="0" width="160" height="120" fill="#c5d6c8" />
          <circle cx="50" cy="40" r="28" fill="#d4a94f" opacity="0.85" />
        </g>
      )}
      {show(2) && (
        <g data-segment="2">
          <rect x="160" y="0" width="160" height="120" fill="#9db89e" />
          <path d="M160 80 Q240 40 320 70 L320 120 L160 120 Z" fill="#7a9b7c" />
        </g>
      )}
      {show(3) && (
        <g data-segment="3">
          <rect x="0" y="120" width="160" height="120" fill="#6e8f72" />
          <ellipse cx="80" cy="170" rx="90" ry="30" fill="#4a6b52" opacity="0.5" />
        </g>
      )}
      {show(4) && (
        <g data-segment="4">
          <rect x="160" y="120" width="160" height="120" fill="#3d5c45" />
          <path d="M160 200 Q240 160 320 210 L320 240 L160 240 Z" fill="#2d4638" />
          <path d="M200 200 L210 150 L220 200 Z" fill="#234432" />
          <path d="M260 205 L268 165 L276 205 Z" fill="#234432" />
        </g>
      )}
    </svg>
  )
}