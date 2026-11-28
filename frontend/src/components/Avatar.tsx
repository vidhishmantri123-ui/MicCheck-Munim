const COLORS = [
  'bg-primary-tint text-primary-dark',
  'bg-blue-100 text-blue-700',
  'bg-amber-100 text-amber-700',
  'bg-purple-100 text-purple-700',
  'bg-rose-100 text-rose-700',
];

/** Circle with the first character of the name (Devanagari-safe). */
export function Avatar({ name }: { name: string }) {
  const first = Array.from(name.trim())[0] ?? '?';
  let hash = 0;
  for (const ch of name) hash = (hash + ch.codePointAt(0)!) % COLORS.length;
  return (
    <span
      className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-bold ${COLORS[hash]}`}
      aria-hidden="true"
    >
      {first}
    </span>
  );
}