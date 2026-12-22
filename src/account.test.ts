import { beforeEach, describe, expect, test, vi } from 'vitest'
import { Account, type Backend } from './account'
import { EMPTY, apply, diff, type Changes, type Item } from './data'
import type { Data, Plan } from './types'

const cls = (id: string, name = id) => ({ id, name, minutes: 45 })
const plan = (id: string, title = id): Plan => ({ id, classId: 'c', title, date: '2026-12-22', groups: [] })
const data = (classes: Data['classes'], plans: Plan[] = []): Data => ({ version: 1, classes, plans })
const titles = (a: Account) => a.data.plans.map((p) => p.title).sort()

function memoryStorage() {
  const map = new Map<string, string>()
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
  }
}

/** A stand-in for Firestore: one shared copy, pushed to every listening device. */
class Cloud {
  items = new Map<string, Item>()
  listeners = new Set<() => void>()
  commits = 0

  device() {
    const state = { online: true, reject: false, waiting: [] as (() => void)[] }
    const backend: Backend = {
      listen: (onItems) => {
        const push = () => state.online && onItems(structuredClone([...this.items.values()]))
        this.listeners.add(push)
        push()
        return () => void this.listeners.delete(push)
      },
      commit: (changes: Changes) =>
        new Promise((resolve, reject) => {
          if (state.reject) return reject(new Error('denied'))
          const send = () => {
            this.commits++
            for (const [id, item] of changes) {
              if (item) this.items.set(id, structuredClone(item))
              else this.items.delete(id)
            }
            this.listeners.forEach((push) => push())
            resolve()
          }
          if (state.online) send()
          else state.waiting.push(send)
        }),
    }
    return { backend, state }
  }
}

const noop = () => {}
const settle = () => vi.advanceTimersByTimeAsync(1000)
let cloud: Cloud

beforeEach(() => {
  vi.useFakeTimers()
  cloud = new Cloud()
})

function device(storage = memoryStorage(), guest: Data = EMPTY, onAdded = noop) {
  const { backend, state } = cloud.device()
  const account = new Account('mom', storage, noop)
  const edit = (fn: (d: Data) => Data) => account.change(diff(account.data, fn(account.data)))
  const connect = () => account.connect(backend, guest, onAdded)
  return { account, state, storage, edit, connect }
}

const addPlan = (p: Plan) => (d: Data) => ({ ...d, plans: [...d.plans, p] })
const rename = (id: string, title: string) => (d: Data) => ({
  ...d,
  plans: d.plans.map((p) => (p.id === id ? { ...p, title } : p)),
})
const remove = (id: string) => (d: Data) => ({ ...d, plans: d.plans.filter((p) => p.id !== id) })

describe('syncing', () => {
  test('edits and deletes on the computer reach the phone', async () => {
    const computer = device()
    const phone = device()
    computer.connect()
    phone.connect()
    computer.edit(addPlan(plan('a')))
    computer.edit(addPlan(plan('b')))
    await settle()
    expect(titles(phone.account)).toEqual(['a', 'b'])
    phone.edit(remove('a'))
    await settle()
    expect(titles(computer.account)).toEqual(['b'])
    expect(computer.account.status).toBe('synced')
  })

  test('typing is sent once she pauses, not on every key', async () => {
    const computer = device()
    computer.connect()
    computer.edit(addPlan(plan('a', '')))
    for (const t of ['L', 'Le', 'Leg', 'Legs']) computer.edit(rename('a', t))
    await settle()
    expect(cloud.commits).toBe(1)
    expect(titles(computer.account)).toEqual(['Legs'])
  })

  test('an update from the phone does not undo what is being typed here', async () => {
    const computer = device()
    const phone = device()
    computer.connect()
    phone.connect()
    computer.edit(addPlan(plan('a')))
    await settle()
    computer.edit(rename('a', 'typing'))
    phone.edit(addPlan(plan('b')))
    phone.account.flush()
    await vi.advanceTimersByTimeAsync(10)
    expect(titles(computer.account)).toEqual(['b', 'typing'])
  })

  test('an edit made while the last one is still sending is kept', async () => {
    const computer = device()
    computer.connect()
    computer.edit(addPlan(plan('a', 'one')))
    computer.state.online = false
    await settle()
    computer.edit(rename('a', 'two'))
    computer.state.online = true
    computer.state.waiting.splice(0).forEach((send) => send())
    await vi.advanceTimersByTimeAsync(10)
    expect(titles(computer.account)).toEqual(['two'])
    await settle()
    expect((cloud.items.get('a') as { value: Plan }).value.title).toBe('two')
  })

  test('offline edits survive closing the app and sync later', async () => {
    const storage = memoryStorage()
    const first = device(storage)
    first.connect()
    first.state.online = false
    first.edit(addPlan(plan('a')))
    await settle()
    first.account.disconnect()

    const reopened = device(storage)
    expect(titles(reopened.account)).toEqual(['a'])
    expect(reopened.account.loaded).toBe(true)
    reopened.connect()
    await settle()
    expect(cloud.items.has('a')).toBe(true)
    expect(reopened.account.hasUnsaved).toBe(false)
  })

  test('a refused save keeps the change on the device', async () => {
    const computer = device()
    computer.connect()
    computer.state.reject = true
    computer.edit(addPlan(plan('a')))
    await settle()
    expect(computer.account.status).toBe('error')
    expect(titles(computer.account)).toEqual(['a'])
    computer.state.reject = false
    computer.edit(addPlan(plan('b')))
    await settle()
    expect(cloud.items.size).toBe(2)
    expect(computer.account.status).toBe('synced')
  })
})

describe('signing in for the first time', () => {
  test('plans already on the device are added, without replacing newer online ones', async () => {
    cloud.items.set('a', { kind: 'plan', value: plan('a', 'newer online') })
    const added = vi.fn()
    const computer = device(memoryStorage(), data([cls('c')], [plan('a', 'old'), plan('b')]), added)
    computer.connect()
    await settle()
    expect(added).toHaveBeenCalledOnce()
    expect(titles(computer.account)).toEqual(['b', 'newer online'])
    expect([...cloud.items.keys()].sort()).toEqual(['a', 'b', 'c'])
  })

  test('nothing is handed over until the account has answered', () => {
    const added = vi.fn()
    const computer = device(memoryStorage(), data([cls('c')]), added)
    computer.state.online = false
    computer.connect()
    expect(added).not.toHaveBeenCalled()
    expect(computer.account.loaded).toBe(false)
  })
})

test('her name syncs to her other devices', async () => {
  const computer = device()
  const phone = device()
  computer.connect()
  phone.connect()
  computer.edit((d) => ({ ...d, name: 'Pat' }))
  await settle()
  expect(phone.account.data.name).toBe('Pat')
})

test('undoing a delete leaves other changes alone', () => {
  const before = data([cls('c')], [plan('a'), plan('b')])
  const after = remove('a')(before)
  const undo = diff(after, before)
  const later = addPlan(plan('from phone'))(after)
  expect(apply(later, undo).plans.map((p) => p.id).sort()).toEqual(['a', 'b', 'from phone'])
})
