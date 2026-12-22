import type { Song } from './types'

/** Accepts a Spotify share link or URI and returns "track/<id>", or null. */
export function parseSpotify(text: string): string | null {
  const match = text
    .trim()
    .match(
      /^(?:(?:https?:\/\/)?open\.spotify\.com\/(?:intl-[a-z-]+\/)?|spotify:)(track|album|playlist)[/:]([A-Za-z0-9]{10,40})(?:[?#/].*)?$/,
    )
  return match ? `${match[1]}/${match[2]}` : null
}

export const embedUrl = (ref: string) => `https://open.spotify.com/embed/${ref}`

export const searchUrl = (title: string) =>
  `https://open.spotify.com/search/${encodeURIComponent(title)}`

/** Looks up the title with Spotify's public oEmbed endpoint. No login needed. */
export async function songFromLink(ref: string): Promise<Song> {
  try {
    const page = encodeURIComponent(`https://open.spotify.com/${ref}`)
    const response = await fetch(`https://open.spotify.com/oembed?url=${page}`)
    if (response.ok) {
      const { title } = await response.json()
      if (typeof title === 'string' && title) return { title, spotify: ref }
    }
  } catch {
    // Offline or blocked: the link still works, so keep it with a plain title.
  }
  return { title: `Spotify ${ref.split('/')[0]}`, spotify: ref }
}
