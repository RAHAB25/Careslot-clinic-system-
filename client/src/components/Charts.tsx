export interface BarDatum {
  label: string
  value: number
  title?: string
}

interface BarChartProps {
  data: BarDatum[]
  ariaLabel: string
  labelEvery?: number
}

export function BarChart({ data, ariaLabel, labelEvery = 1 }: BarChartProps) {
  const max = Math.max(1, ...data.map((d) => d.value))

  return (
    <div className="bar-chart" role="img" aria-label={ariaLabel}>
      {data.map((d, index) => (
        <div key={`${d.label}-${index}`} className="bar-col" title={d.title ?? `${d.label}: ${d.value}`}>
          <span className="bar-value">{d.value > 0 ? d.value : ''}</span>
          <div className="bar-track">
            <div className="bar" style={{ height: `${(d.value / max) * 100}%` }} />
          </div>
          <span className="bar-label">{index % labelEvery === 0 ? d.label : ''}</span>
        </div>
      ))}
    </div>
  )
}

export function HorizontalBars({ data }: { data: BarDatum[] }) {
  const max = Math.max(1, ...data.map((d) => d.value))

  return (
    <ul className="hbars">
      {data.map((d) => (
        <li key={d.label}>
          <span className="hbar-label">{d.label}</span>
          <div className="hbar-track">
            <div className="hbar" style={{ width: `${(d.value / max) * 100}%` }} />
          </div>
          <span className="hbar-value">{d.value}</span>
        </li>
      ))}
    </ul>
  )
}