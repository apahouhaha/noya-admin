// Graphiques en SVG : une seule échelle, survol au doigt ou à la souris, tableau accessible. Couleurs validées sur ce fond.
import { useEffect, useRef, useState } from 'react'
import { num } from '../lib/format'

function useWidth() {
  const ref = useRef(null), [w, set] = useState(0)
  useEffect(() => { const o = new ResizeObserver(([e]) => set(Math.round(e.contentRect.width))); o.observe(ref.current); return () => o.disconnect() }, [])
  return [ref, w]
}
const nice = (max) => { if (max <= 4) return 4; const p = 10 ** Math.floor(Math.log10(max)); return [1, 2, 2.5, 5, 10].map((x) => x * p).find((x) => x >= max) }
const day = (d) => `${d.slice(8, 10)}/${d.slice(5, 7)}`

/** labels : textes d'axe ; series : [{ name, color, values }] ; null = non mesuré (jamais dessiné comme zéro). */
export function LineChart({ labels, series, height = 190, unit = '', max, format = num, dates = true }) {
  const [ref, w] = useWidth(), [at, setAt] = useState(null)
  const L = 38, R = 8, T = 10, B = 24, n = labels.length, top = max ?? nice(Math.max(0, ...series.flatMap((s) => s.values.map((v) => v ?? 0))))
  const x = (i) => L + (n < 2 ? 0 : (i * (w - L - R)) / (n - 1)), y = (v) => T + (1 - v / top) * (height - T - B), name = (i) => (dates ? day(labels[i]) : labels[i])
  const path = (vals) => vals.reduce((p, v, i) => (v === null || v === undefined ? p : `${p}${p && vals[i - 1] !== null && vals[i - 1] !== undefined ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`), '')
  const move = (e) => { const r = ref.current.getBoundingClientRect(), i = Math.round(((e.clientX - r.left - L) / (w - L - R)) * (n - 1)); setAt(Math.max(0, Math.min(n - 1, i))) }
  const ticks = [0, 0.5, 1].map((f) => f * top), every = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(w / 90))))
  const empty = series.every((s) => s.values.every((v) => v === null || v === undefined))
  return <div className="grid" style={{ gap: 8 }}>
    {series.length > 1 && <div className="legend">{series.map((s) => <span key={s.name}><i style={{ background: s.color }} />{s.name}</span>)}</div>}
    <div className="chart" ref={ref} onPointerMove={move} onPointerDown={move} onPointerLeave={() => setAt(null)} style={{ touchAction: 'pan-y' }}>
      <svg height={height} role="img" aria-label={series.map((s) => `${s.name} : dernier relevé ${format(s.values.findLast((v) => v !== null && v !== undefined))}${unit}`).join(', ')}>
        {w > 0 && ticks.map((t) => <g key={t}><line x1={L} x2={w - R} y1={y(t)} y2={y(t)} stroke="var(--line)" /><text x={L - 7} y={y(t) + 4} textAnchor="end" fontSize="11.5" fill="var(--ink-3)">{num(t)}</text></g>)}
        {w > 0 && labels.map((l, i) => (i % every === 0 && (n - 1 - i >= every * 0.6 || i === n - 1)) && <text key={l + i} x={x(i)} y={height - 6} textAnchor={i === 0 ? 'start' : 'middle'} fontSize="11.5" fill="var(--ink-3)">{name(i)}</text>)}
        {w > 0 && series.map((s) => <path key={s.name} d={path(s.values)} fill="none" stroke={s.color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />)}
        {at !== null && w > 0 && <><line x1={x(at)} x2={x(at)} y1={T} y2={height - B} stroke="var(--ink-3)" strokeDasharray="3 3" />{series.map((s) => s.values[at] !== null && s.values[at] !== undefined && <circle key={s.name} cx={x(at)} cy={y(s.values[at])} r="4.5" fill={s.color} stroke="var(--panel)" strokeWidth="2" />)}</>}
        {empty && w > 0 && <text x={w / 2} y={height / 2} textAnchor="middle" fill="var(--ink-2)" fontSize="13.5">Pas encore de relevé</text>}
      </svg>
      {at !== null && !empty && <div className="tip" style={{ left: Math.max(70, Math.min(w - 70, x(at))), top: T + 4 }}><strong>{name(at)}</strong>{series.map((s) => <div key={s.name}>{s.name} : {s.values[at] === null || s.values[at] === undefined ? 'non mesuré' : format(s.values[at]) + unit}</div>)}</div>}
    </div>
  </div>
}
export function BarChart({ labels, values, name, color = 'var(--s1)', height = 150 }) {
  const [ref, w] = useWidth(), [at, setAt] = useState(null), L = 30, B = 22, T = 8, n = labels.length, top = nice(Math.max(0, ...values)), step = (w - L) / Math.max(1, n), bw = Math.max(2, Math.min(26, step - 2)), H = height - T - B
  const every = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(w / 80))))
  return <div className="chart" ref={ref} onPointerLeave={() => setAt(null)}>
    <svg height={height} role="img" aria-label={`${name} : ${num(values.reduce((a, b) => a + b, 0))} sur la période`}>
      {w > 0 && [0, top].map((t) => <g key={t}><line x1={L} x2={w} y1={T + (1 - t / top) * H} y2={T + (1 - t / top) * H} stroke="var(--line)" /><text x={L - 6} y={T + (1 - t / top) * H + 4} textAnchor="end" fontSize="11.5" fill="var(--ink-3)">{num(t)}</text></g>)}
      {w > 0 && values.map((v, i) => { const h = (v / top) * H, x = L + i * step + (step - bw) / 2; return <g key={labels[i]} onPointerEnter={() => setAt(i)} onPointerDown={() => setAt(i)}><rect x={L + i * step} y={T} width={step} height={H} fill="transparent" />{v > 0 && <path d={`M${x} ${T + H}v${-Math.max(h - 3, 0)}q0-3 3-3h${Math.max(bw - 6, 0)}q3 0 3 3v${Math.max(h - 3, 0)}z`} fill={color} opacity={at === null || at === i ? 1 : 0.5} />}</g> })}
      {w > 0 && labels.map((l, i) => i % every === 0 && <text key={l} x={L + i * step + step / 2} y={height - 5} textAnchor="middle" fontSize="11.5" fill="var(--ink-3)">{day(l)}</text>)}
    </svg>
    {at !== null && <div className="tip" style={{ left: Math.max(60, Math.min(w - 60, L + at * step + step / 2)), top: T + 6 }}><strong>{day(labels[at])}</strong> : {num(values[at])}</div>}
  </div>
}
