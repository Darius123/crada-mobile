import type { Signal } from './terminal-api'

/** A signal in a few characters: '37¢ → 96¢' +59, '44% · fair 15%' YES, … */
export function brief(s: Signal): { text: string; value?: string; up?: boolean } {
  const d = s.detail
  let m = d.match(/(Up|Down) (\d+) points? in 24h(?:, (\d+)¢ → (\d+)¢| to (\d+)¢)/)
  if (m) {
    const now = +(m[4] ?? m[5]), dd = (m[1] === 'Up' ? 1 : -1) * +m[2]
    return { text: `${m[3] ?? now - dd}¢ → ${now}¢`, value: `${dd > 0 ? '+' : '−'}${m[2]}`, up: dd > 0 }
  }
  if ((m = d.match(/^Bought (.+) at (\d+)¢/))) return { text: `${m[1]} at ${m[2]}¢` }
  if ((m = d.match(/^Market (\d+)%, Crada fair (\d+)%\. Buy (YES|NO)/))) return { text: `${m[1]}% · fair ${m[2]}%`, value: m[3] }
  if ((m = d.match(/^Kalshi ([\d.]+)% vs Polymarket ([\d.]+)%/))) return { text: `Kalshi ${m[1]}% · Poly ${m[2]}%` }
  return { text: d.replace(/ on (Polymarket|Kalshi)/, '').split('. ')[0] }
}
