import { canEncode128, code128Widths } from '@shared/barcode';

/** Code 128 barcode as crisp SVG (prints sharp at any size). Renders nothing for text it cannot encode. */
export function Barcode({ value, height = 48, className }: { value: string; height?: number; className?: string }) {
  if (!canEncode128(value)) return null;
  const widths = code128Widths(value);
  const quiet = 10;
  const total = widths.reduce((a, b) => a + b, 0) + quiet * 2;
  let x = quiet;
  const bars: { x: number; w: number }[] = [];
  widths.forEach((w, i) => {
    if (i % 2 === 0) bars.push({ x, w });
    x += w;
  });
  return (
    <svg
      role="img"
      aria-label={value}
      viewBox={`0 0 ${total} ${height}`}
      preserveAspectRatio="none"
      shapeRendering="crispEdges"
      className={className}
      style={{ height }}
    >
      <rect width={total} height={height} fill="#fff" />
      {bars.map((b) => (
        <rect key={b.x} x={b.x} width={b.w} height={height} fill="#000" />
      ))}
    </svg>
  );
}
