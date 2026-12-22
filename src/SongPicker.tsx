import { useState, type FormEvent } from 'react'
import { embedUrl, parseSpotify, searchUrl, songFromLink } from './spotify'
import type { Song } from './types'

export function SongPicker({ song, onChange }: { song: Song | null; onChange: (s: Song | null) => void }) {
  const [text, setText] = useState('')
  const [loading, setLoading] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [error, setError] = useState('')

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
          <input
            aria-label="Song name or Spotify link"
            placeholder="Song name or Spotify link"
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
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
