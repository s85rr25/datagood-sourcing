/** The DataGood heart: half filled coral, half a connected line of data points. */
export function Heart({ size = 30 }: { size?: number }) {
  return (
    <svg className="heart" width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <path d="M32 56 C12 40 6 30 6 21 C6 13 12 8 19 8 C25 8 29 11 32 16 Z" fill="#ffa69e" />
      <path d="M32 16 L40 10 L49 12 L57 22 L54 34 L32 56" fill="none" stroke="#37474f" strokeWidth="3" strokeLinejoin="round" />
      <g fill="#fff" stroke="#37474f" strokeWidth="2.5">
        {[[32, 16], [40, 10], [49, 12], [57, 22], [54, 34], [32, 56]].map(([x, y]) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r="3" />
        ))}
      </g>
    </svg>
  );
}
