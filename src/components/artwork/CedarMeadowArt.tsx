/** Original SVG — see src/assets/artwork/PROVENANCE.md */

export function CedarMeadowArt({ visibleSegments }: { visibleSegments: number }) {
  const show = (n: number) => visibleSegments >= n
  return (
    <svg viewBox="0 0 320 240" className="h-full w-full" aria-hidden>
      <rect width="320" height="240" fill="#eef2ea" />
      {show(1) && (
        <g data-segment="1">
          <rect x="0" y="0" width="160" height="120" fill="#b8cfc0" />
          <circle cx="100" cy="35" r="22" fill="#e8c468" opacity="0.7" />
        </g>
      )}
      {show(2) && (
        <g data-segment="2">
          <rect x="160" y="0" width="160" height="120" fill="#8faf9a" />
          <path d="M170 110 L185 50 L200 110 Z" fill="#3d5c45" />
          <path d="M230 115 L248 45 L266 115 Z" fill="#2f4a38" />
        </g>
      )}
      {show(3) && (
        <g data-segment="3">
          <rect x="0" y="120" width="160" height="120" fill="#7d9d88" />
          <ellipse cx="70" cy="200" rx="70" ry="18" fill="#c9e0b8" />
        </g>
      )}
      {show(4) && (
        <g data-segment="4">
          <rect x="160" y="120" width="160" height="120" fill="#5a7d66" />
          <path d="M160 180 Q240 150 320 175 L320 240 L160 240 Z" fill="#466552" />
          <path d="M190 175 L202 95 L214 175 Z" fill="#2d4638" />
        </g>
      )}
    </svg>
  )
}