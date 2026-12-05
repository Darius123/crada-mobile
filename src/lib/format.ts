export function usd(n: number | null | undefined): string {
  if (n == null || !Number.isFinite(n)) return '—'
  const a = Math.abs(n)
  if (a >= 1000) return `$${n.toLocaleString('en-US', { maximumFractionDigits: 0 })}`
  if (a >= 1) return `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
  if (a === 0) return '$0'
  return `$${n.toPrecision(3)}`
}

export function compact(n: number | null | undefined, prefix = '$'): string {
  if (n == null || !Number.isFinite(n)) return '—'
  const a = Math.abs(n)
  const [d, s] = a >= 1e12 ? [1e12, 'T'] : a >= 1e9 ? [1e9, 'B'] : a >= 1e6 ? [1e6, 'M'] : a >= 1e3 ? [1e3, 'K'] : [1, '']
  return `${prefix}${(n / d).toFixed(d === 1 ? 0 : 1)}${s}`
}

export function pct(n: number | null | undefined, digits = 1): string {
  if (n == null || !Number.isFinite(n)) return '—'
  return `${n >= 0 ? '+' : ''}${n.toFixed(digits)}%`
}

/** 0.374 -> "37%" (a probability shown as a price in cents reads the same) */
export function prob(p: number | null | undefined): string {
  if (p == null || !Number.isFinite(p)) return '—'
  const v = p * 100
  return v > 0 && v < 1 ? '<1%' : v > 99 && v < 100 ? '>99%' : `${Math.round(v)}%`
}

export function changeColor(n: number | null | undefined): string {
  if (n == null || n === 0) return '#a3a3a3'
  return n > 0 ? '#34d399' : '#fb7185'
}

export function shortDate(unix: number): string {
  return new Date(unix * 1000).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

export function ago(iso: string | null): string {
  if (!iso) return ''
  const s = (Date.now() - new Date(iso).getTime()) / 1000
  if (s < 3600) return `${Math.max(1, Math.round(s / 60))}m old`
  if (s < 86400) return `${Math.round(s / 3600)}h old`
  return `${Math.round(s / 86400)}d old`
}

export function since(ms: number | undefined, now: number): string {
  if (!ms) return ''
  const s = Math.max(0, Math.round((now - ms) / 1000))
  return s < 60 ? `${s}s ago` : `${Math.round(s / 60)}m ago`
}
