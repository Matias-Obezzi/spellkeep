const UNITS = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc']

/** 1234 -> "1.2K". Past the named units it falls back to 1.2e39. */
export function fmt(n: number): string {
  if (n < 1000) return String(Math.floor(n))
  let u = Math.floor(Math.log10(n) / 3)
  if (u >= UNITS.length) return n.toExponential(1).replace('+', '')
  let v = n / 1000 ** u
  if (v >= 999.95 && u < UNITS.length - 1) {
    v /= 1000
    u++
  }
  return (v < 1 ? '1.0' : v.toFixed(1)) + UNITS[u]
}
export function fmtTime(s: number): string {
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  return h ? `${h} h ${m} min` : m ? `${m} min` : `${Math.floor(s)} s`
}
