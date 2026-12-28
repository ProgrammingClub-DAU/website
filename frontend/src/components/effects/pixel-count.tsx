const PER_ROW = 20;

/** A number of people as that many pixels. Decoration beside the number itself. */
export function PixelCount({ value, className }: { value: number; className?: string }) {
  const rows = Math.max(1, Math.ceil(value / PER_ROW));
  let path = "";
  for (let i = 0; i < value; i++) path += `M${i % PER_ROW} ${Math.floor(i / PER_ROW)}h.7v.7h-.7z`;
  return (
    <svg aria-hidden viewBox={`0 0 ${PER_ROW} ${rows}`} width={PER_ROW * 7} height={rows * 7} className={className}>
      <path d={path} fill="currentColor" />
    </svg>
  );
}
