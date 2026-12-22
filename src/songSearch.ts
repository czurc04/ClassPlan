export type SongMatch = { title: string; artist: string }

const cache = new Map<string, SongMatch[]>()

/** Finds songs with Apple's public iTunes Search API. No key or login needed. */
export async function searchSongs(term: string, signal: AbortSignal): Promise<SongMatch[]> {
  const key = term.toLowerCase()
  const cached = cache.get(key)
  if (cached) return cached

  const query = new URLSearchParams({ media: 'music', entity: 'song', country: 'US', limit: '20', term })
  const response = await fetch(`https://itunes.apple.com/search?${query}`, { signal })
  if (!response.ok) throw new Error(`Song search failed: ${response.status}`)
  const { results } = (await response.json()) as {
    results: { trackName?: string; artistName?: string }[]
  }

  // The same song is often listed once per album.
  const unique = new Map<string, SongMatch>()
  for (const { trackName, artistName } of results) {
    if (!trackName || !artistName) continue
    const id = `${trackName}|${artistName}`.toLowerCase()
    if (!unique.has(id)) unique.set(id, { title: trackName, artist: artistName })
  }
  const matches = [...unique.values()].slice(0, 6)
  cache.set(key, matches)
  return matches
}
