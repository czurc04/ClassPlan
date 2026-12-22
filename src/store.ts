import { useCallback, useEffect, useState } from 'react'
import type { Data } from './types'

const KEY = 'classplan'
const EMPTY: Data = { version: 1, classes: [], plans: [] }

export const newId = () => crypto.randomUUID()

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null
const hasStrings = (v: Record<string, unknown>, ...keys: string[]) =>
  keys.every((k) => typeof v[k] === 'string')

function isGroup(g: unknown): boolean {
  return (
    isObject(g) &&
    hasStrings(g, 'id', 'name') &&
    typeof g.minutes === 'number' &&
    (g.song === null || (isObject(g.song) && hasStrings(g.song, 'title'))) &&
    Array.isArray(g.exercises) &&
    g.exercises.every((e) => isObject(e) && hasStrings(e, 'id', 'name', 'sets', 'reps', 'weight', 'notes'))
  )
}

/** Returns the data if the text is a valid ClassPlan save, otherwise null. */
export function parseData(text: string): Data | null {
  try {
    const d: unknown = JSON.parse(text)
    const ok =
      isObject(d) &&
      d.version === 1 &&
      Array.isArray(d.classes) &&
      d.classes.every((c) => isObject(c) && hasStrings(c, 'id', 'name') && typeof c.minutes === 'number') &&
      Array.isArray(d.plans) &&
      d.plans.every(
        (p) =>
          isObject(p) &&
          hasStrings(p, 'id', 'classId', 'title', 'date') &&
          Array.isArray(p.groups) &&
          p.groups.every(isGroup),
      )
    return ok ? (d as Data) : null
  } catch {
    return null
  }
}

function load(): Data {
  const text = localStorage.getItem(KEY)
  if (!text) return EMPTY
  const data = parseData(text)
  // Never overwrite plans we could not read; set them aside first.
  if (!data) localStorage.setItem(`${KEY}-unreadable`, text)
  return data ?? EMPTY
}

type Undo = { message: string; before: Data }

export function useStore() {
  const [data, setData] = useState(load)
  const [undo, setUndo] = useState<Undo | null>(null)
  const [saveFailed, setSaveFailed] = useState(false)

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(data))
      setSaveFailed(false)
    } catch {
      setSaveFailed(true)
    }
  }, [data])

  // Keep two open tabs in step, so one cannot overwrite the other.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      const next = e.key === KEY && e.newValue ? parseData(e.newValue) : null
      if (next) {
        setUndo(null)
        setData(next)
      }
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const update = useCallback((change: (d: Data) => Data) => {
    setUndo(null)
    setData(change)
  }, [])

  /** Like update, but offers an Undo until the next change. */
  const updateWithUndo = useCallback(
    (message: string, change: (d: Data) => Data) => {
      setUndo({ message, before: data })
      setData(change)
    },
    [data],
  )

  const runUndo = () => {
    if (undo) setData(undo.before)
    setUndo(null)
  }

  return { data, update, updateWithUndo, undo, runUndo, dismissUndo: () => setUndo(null), saveFailed }
}

export type Store = ReturnType<typeof useStore>
