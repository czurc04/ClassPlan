import { useEffect, useId, useState, type FormEvent, type KeyboardEvent } from 'react'
import { embedUrl, parseSpotify, searchUrl, songFromLink } from './spotify'
import { searchSongs, type SongMatch } from './songSearch'
import type { Song } from './types'

export function SongPicker({ song, onChange }: { song: Song | null; onChange: (s: Song | null) => void }) {
  const [text, setText] = useState('')
  const [loading, setLoading] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [error, setError] = useState('')
  const [matches, setMatches] = useState<SongMatch[]>([])
  const [active, setActive] = useState(-1)
  const listId = useId()

  // Suggest songs once she pauses typing. If the search is down, typing still works.
  useEffect(() => {
    const term = text.trim()
    setMatches([])
    setActive(-1)
    if (term.length < 2 || /^(https?:|spotify:)|spotify\.(com|link)/i.test(term)) return
    const controller = new AbortController()
    const timer = setTimeout(() => {
      searchSongs(term, controller.signal)
        .then((found) => {
          if (!controller.signal.aborted) setMatches(found)
        })
        .catch(() => {})
    }, 350)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [text])

  function choose(match: SongMatch) {
    setError('')
    setText('')
    onChange({ title: `${match.title} – ${match.artist}` })
  }

  function onKeyDown(e: KeyboardEvent) {
    if (!matches.length) return
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      const step = e.key === 'ArrowDown' ? 1 : -1
      setActive((active + step + matches.length + (active < 0 && step < 0 ? 1 : 0)) % matches.length)
    } else if (e.key === 'Enter' && active >= 0) {
      e.preventDefault()
      choose(matches[active])
    } else if (e.key === 'Escape') {
      setMatches([])
      setActive(-1)
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    const value = text.trim()
    if (!value || loading) return
    const ref = parseSpotify(value)
    if (!ref && /^(https?:|spotify:)|spotify\.(com|link)/i.test(value)) {
      setError("That link won't work here. In Spotify, choose Share, then Copy song link.")
      return
    }
    setError('')
    if (ref) {
      setLoading(true)
      onChange(await songFromLink(ref))
      setLoading(false)
    } else {
      onChange({ title: value })
    }
    setText('')
  }

  if (!song) {
    return (
      <>
        <form className="song-form" onSubmit={submit}>
          <span aria-hidden="true">♪</span>
          <div className="song-search">
            <input
              role="combobox"
              aria-label="Song name or Spotify link"
              aria-autocomplete="list"
              aria-expanded={matches.length > 0}
              aria-controls={listId}
              aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
              autoComplete="off"
              placeholder="Song name or Spotify link"
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={onKeyDown}
              onBlur={() => setMatches([])}
            />
            <ul id={listId} role="listbox" aria-label="Song suggestions" hidden={!matches.length}>
              {matches.map((m, i) => (
                <li
                  key={`${m.title}|${m.artist}`}
                  id={`${listId}-${i}`}
                  role="option"
                  aria-selected={i === active}
                  // Keeps focus in the box, so the list is still there to click.
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => choose(m)}
                >
                  <strong>{m.title}</strong>
                  <span className="label">{m.artist}</span>
                </li>
              ))}
            </ul>
          </div>
          <button className="quiet" disabled={loading}>
            {loading ? 'Adding' : 'Add song'}
          </button>
        </form>
        {error && <p className="field-error" role="alert">{error}</p>}
      </>
    )
  }

  return (
    <div className="song">
      <div className="song-bar">
        <span aria-hidden="true">♪</span>
        <span className="song-title">{song.title}</span>
        {song.spotify ? (
          <button onClick={() => setPlaying(!playing)} aria-expanded={playing}>
            {playing ? 'Hide player' : 'Show player'}
          </button>
        ) : (
          <a href={searchUrl(song.title)} target="_blank" rel="noreferrer">
            Find on Spotify
          </a>
        )}
        <button
          onClick={() => {
            setPlaying(false)
            onChange(null)
          }}
        >
          Change
        </button>
      </div>
      {playing && song.spotify && (
        <iframe
          src={embedUrl(song.spotify)}
          title={`Spotify player: ${song.title}`}
          height={song.spotify.startsWith('track/') ? 80 : 152}
          allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
        />
      )}
    </div>
  )
}
