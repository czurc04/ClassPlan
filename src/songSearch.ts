export type SongMatch = { title: string; artist: string }

const TIMEOUT = 4000
const cache = new Map<string, SongMatch[]>()
let deezerRetryAt = 0

/**
 * Finds songs from the first few letters. Deezer understands partial words
 * ("levit" finds Levitating), so it goes first. Apple only matches whole words
 * and is the backup. Neither needs a key or login.
 */
export async function searchSongs(term: string): Promise<SongMatch[]> {
  const key = term.toLowerCase()
  const cached = cache.get(key)
  if (cached) return cached

  let found: SongMatch[] | null = null
  if (Date.now() >= deezerRetryAt) {
    try {
      found = await searchDeezer(term)
    } catch {
      deezerRetryAt = Date.now() + 60_000
    }
  }
  const matches = tidy(found ?? (await searchApple(term)))
  cache.set(key, matches)
  return matches
}

/** The same song is often listed several times: per album, or with and without "(feat. …)". */
export function tidy(songs: SongMatch[]): SongMatch[] {
  const unique = new Map<string, SongMatch>()
  for (const song of songs) {
    const title = song.title.replace(/\s*[([](feat|ft|with)\b[^)\]]*[)\]]/i, '')
    const id = `${title}|${song.artist}`.toLowerCase()
    if (!unique.has(id)) unique.set(id, song)
  }
  return [...unique.values()].slice(0, 6)
}

async function searchApple(term: string): Promise<SongMatch[]> {
  const query = new URLSearchParams({ media: 'music', entity: 'song', country: 'US', limit: '20', term })
  const response = await fetch(`https://itunes.apple.com/search?${query}`, {
    signal: AbortSignal.timeout(TIMEOUT),
  })
  if (!response.ok) throw new Error(`Song search failed: ${response.status}`)
  const { results } = (await response.json()) as {
    results: { trackName?: string; artistName?: string }[]
  }
  return results.flatMap((r) =>
    r.trackName && r.artistName ? [{ title: r.trackName, artist: r.artistName }] : [],
  )
}

// Deezer can only be called from a web page by loading its answer as a script.
// That script runs in a sandboxed frame, which cannot reach this page, the
// signed-in account or saved plans. All it can do is post a message back.
const FRAME = `<script>
addEventListener('message', (e) => {
  if (e.source !== parent) return
  const { id, url } = e.data
  const script = document.createElement('script')
  window['cb' + id] = (answer) => { parent.postMessage({ id, answer }, '*'); script.remove() }
  script.onerror = () => { parent.postMessage({ id, answer: null }, '*'); script.remove() }
  script.src = url + '&callback=cb' + id
  document.head.append(script)
})
</script>`

let frame: Promise<Window> | null = null
let nextId = 0

function openFrame(): Promise<Window> {
  frame ??= new Promise((resolve) => {
    const element = document.createElement('iframe')
    element.setAttribute('sandbox', 'allow-scripts')
    element.hidden = true
    element.title = 'Song search'
    element.srcdoc = FRAME
    element.onload = () => resolve(element.contentWindow!)
    document.body.append(element)
  })
  return frame
}

async function searchDeezer(term: string): Promise<SongMatch[]> {
  const target = await openFrame()
  const id = nextId++
  const query = new URLSearchParams({ q: term, limit: '15', output: 'jsonp' })
  const answer = await new Promise<unknown>((resolve, reject) => {
    const finish = () => {
      clearTimeout(timer)
      window.removeEventListener('message', onMessage)
    }
    const onMessage = (e: MessageEvent) => {
      if (e.source !== target || e.data?.id !== id) return
      finish()
      resolve(e.data.answer)
    }
    const timer = setTimeout(() => {
      finish()
      reject(new Error('Song search timed out'))
    }, TIMEOUT)
    window.addEventListener('message', onMessage)
    target.postMessage({ id, url: `https://api.deezer.com/search?${query}` }, '*')
  })
  return readDeezer(answer)
}

export function readDeezer(answer: unknown): SongMatch[] {
  const songs = (answer as { data?: unknown } | null)?.data
  if (!Array.isArray(songs)) throw new Error('Song search failed')
  return songs.flatMap((s) =>
    typeof s?.title === 'string' && typeof s?.artist?.name === 'string'
      ? [{ title: s.title, artist: s.artist.name }]
      : [],
  )
}
