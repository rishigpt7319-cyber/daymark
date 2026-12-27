// Decorative contour field for the Motivation stream card. Drawn in code because the original
// artwork could not be downloaded from Figma in this environment. Swap in the exported SVG when available.
const RINGS = 20;

export function Orbit() {
  const rings = Array.from({ length: RINGS }, (_, i) => {
    const t = i / (RINGS - 1);
    return {
      key: i,
      cx: 112 + t * 34,
      cy: 66 + t * 10,
      rx: 74 - t * 40,
      ry: 54 - t * 36,
      op: 0.95 - t * 0.3,
    };
  });
  return (
    <svg width="180" height="136" viewBox="0 0 180 136" aria-hidden="true" className="block">
      <g stroke="#f2f3ef" strokeWidth="0.7" fill="none" className="orbit-spin" style={{ transformOrigin: '110px 76px' }}>
        <g transform="rotate(-38 110 76)">
          {rings.map((r) => (
            <ellipse key={r.key} cx={r.cx} cy={r.cy} rx={r.rx} ry={r.ry} opacity={r.op} />
          ))}
        </g>
      </g>
      <g stroke="#8a8d87" strokeWidth="0.6" strokeDasharray="2 3" opacity="0.7">
        <line x1="20" y1="72" x2="170" y2="72" />
        <line x1="62" y1="10" x2="62" y2="130" />
      </g>
      <g stroke="#c9ccc6" strokeWidth="0.8">
        <path d="M17 24h8M21 20v8" />
        <path d="M145 104h8M149 100v8" />
      </g>
    </svg>
  );
}
