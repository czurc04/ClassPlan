export function today(): string {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** How she names her plans: "12.06.26" for December 6, 2026. */
export function dateTitle(date: string): string {
  const [y, m, d] = date.split('-')
  return d ? `${m}.${d}.${y.slice(-2)}` : ''
}

export function formatDate(date: string): string {
  if (!date) return 'No date'
  const [y, m, d] = date.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}
