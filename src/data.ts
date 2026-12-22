import type { Data, FitnessClass, Plan } from './types'

export const EMPTY: Data = { version: 1, classes: [], plans: [] }

/** One class or plan, or her name. Each is synced on its own, so edits to different plans never collide. */
export type Item =
  | { kind: 'class'; value: FitnessClass }
  | { kind: 'plan'; value: Plan }
  | { kind: 'profile'; value: { name: string } }

const PROFILE_ID = 'profile'

/** Items to save, by id. null means deleted. */
export type Changes = Map<string, Item | null>

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null
const hasStrings = (v: Record<string, unknown>, ...keys: string[]) =>
  keys.every((k) => typeof v[k] === 'string')
const hasId = (v: Record<string, unknown>) => typeof v.id === 'string' && /^[\w-]{1,100}$/.test(v.id)

const isClass = (c: unknown): c is FitnessClass =>
  isObject(c) && hasId(c) && hasStrings(c, 'name') && typeof c.minutes === 'number'

const isGroup = (g: unknown): boolean =>
  isObject(g) &&
  hasStrings(g, 'id', 'name') &&
  typeof g.minutes === 'number' &&
  (g.song === null || (isObject(g.song) && hasStrings(g.song, 'title'))) &&
  Array.isArray(g.exercises) &&
  g.exercises.every((e) => isObject(e) && hasStrings(e, 'id', 'name', 'sets', 'reps', 'weight', 'notes'))

const isPlan = (p: unknown): p is Plan =>
  isObject(p) &&
  hasId(p) &&
  hasStrings(p, 'classId', 'title', 'date') &&
  Array.isArray(p.groups) &&
  p.groups.every(isGroup)

export const isData = (d: unknown): d is Data =>
  isObject(d) &&
  d.version === 1 &&
  (d.name === undefined || typeof d.name === 'string') &&
  Array.isArray(d.classes) &&
  d.classes.every(isClass) &&
  Array.isArray(d.plans) &&
  d.plans.every(isPlan)

export const isItem = (i: unknown): i is Item =>
  isObject(i) &&
  ((i.kind === 'class' && isClass(i.value)) ||
    (i.kind === 'plan' && isPlan(i.value)) ||
    (i.kind === 'profile' && isObject(i.value) && hasStrings(i.value, 'name')))

/** Returns the data if the text is a valid ClassPlan save, otherwise null. */
export function parseData(text: string): Data | null {
  try {
    const d: unknown = JSON.parse(text)
    return isData(d) ? d : null
  } catch {
    return null
  }
}

function same(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if (!isObject(a) || !isObject(b)) return false
  const keys = Object.keys(a)
  return keys.length === Object.keys(b).length && keys.every((k) => k in b && same(a[k], b[k]))
}

export function toItems(data: Data): Map<string, Item> {
  const profile: [string, Item][] =
    data.name === undefined ? [] : [[PROFILE_ID, { kind: 'profile', value: { name: data.name } }]]
  return new Map<string, Item>([
    ...profile,
    ...data.classes.map((value): [string, Item] => [value.id, { kind: 'class', value }]),
    ...data.plans.map((value): [string, Item] => [value.id, { kind: 'plan', value }]),
  ])
}

export function fromItems(items: Iterable<Item>): Data {
  const data: Data = { version: 1, classes: [], plans: [] }
  for (const item of items) {
    if (item.kind === 'class') data.classes.push(item.value)
    else if (item.kind === 'plan') data.plans.push(item.value)
    else data.name = item.value.name
  }
  return data
}

/** What must change to turn `before` into `after`. */
export function diff(before: Data, after: Data): Changes {
  const a = toItems(before)
  const b = toItems(after)
  const changes: Changes = new Map()
  for (const [id, item] of b) if (!same(a.get(id), item)) changes.set(id, item)
  for (const id of a.keys()) if (!b.has(id)) changes.set(id, null)
  return changes
}

export function apply(data: Data, changes: Changes): Data {
  if (!changes.size) return data
  const items = toItems(data)
  for (const [id, item] of changes) {
    if (item) items.set(id, item)
    else items.delete(id)
  }
  return fromItems(items.values())
}
