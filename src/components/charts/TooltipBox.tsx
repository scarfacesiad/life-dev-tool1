/** Contenitore tooltip coerente con l'app. */
export function TooltipBox({ title, rows }: { title: React.ReactNode; rows: Array<[React.ReactNode, React.ReactNode]> }) {
  return (
    <div className="min-w-32 rounded-2xl bg-surface-strong px-3 py-2 text-xs text-on-strong shadow-soft">
      <div className="mb-1 font-semibold first-letter:uppercase">{title}</div>
      {rows.map(([k, v], i) => (
        <div key={i} className="flex justify-between gap-4">
          <span className="opacity-70">{k}</span>
          <span className="font-semibold tabular-nums">{v}</span>
        </div>
      ))}
    </div>
  )
}
