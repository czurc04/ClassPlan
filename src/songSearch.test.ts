import { expect, test } from 'vitest'
import { readDeezer, tidy } from './songSearch'

test('repeat listings of a song are shown once, but different versions are kept', () => {
  const by = (title: string, artist = 'A') => ({ title, artist })
  const songs = [by('Levitating'), by('Levitating (feat. DaBaby)'), by('levitating'), by('Levitating (Live)'), by('Levitating', 'B')]
  expect(tidy(songs)).toEqual([by('Levitating'), by('Levitating (Live)'), by('Levitating', 'B')])
})

test('an error or odd answer from the song service is not treated as results', () => {
  expect(() => readDeezer({ error: { code: 4 } })).toThrow()
  expect(() => readDeezer(null)).toThrow()
  expect(readDeezer({ data: [{ title: 'X' }, { title: 'Y', artist: { name: 'Z' } }] })).toEqual([{ title: 'Y', artist: 'Z' }])
})
