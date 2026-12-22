import { EMPTY, apply, fromItems, isData, isItem, toItems, type Changes, type Item } from './data'
import type { Data } from './types'

/** Where a signed-in person's plans live. Firebase in the app, a fake in tests. */
export type Backend = {
  /** Calls back with everything stored online, now and whenever it changes. */
  listen(onItems: (items: Item[]) => void, onError: () => void): () => void
  /** Resolves once the changes are safely stored online. */
  commit(changes: Changes): Promise<void>
}

type Storage = Pick<globalThis.Storage, 'getItem' | 'setItem' | 'removeItem'>

export type SyncStatus = 'connecting' | 'saving' | 'synced' | 'error'

/**
 * A signed-in person's plans: the last known online copy, plus changes made here
 * that are not online yet. Both are kept on the device, so edits made offline
 * survive closing the app and are sent later.
 */
export class Account {
  data: Data = EMPTY
  /** False until there is something real to show on this device. */
  loaded = false
  storageFailed = false

  private remote: Data = EMPTY
  private pending: Changes = new Map()
  private sent: Changes = new Map()
  private backend: Backend | null = null
  private stopListening = () => {}
  private online = false
  private failed = false
  private timer: ReturnType<typeof setTimeout> | undefined
  private key: string

  constructor(
    readonly uid: string,
    private storage: Storage,
    private notify: () => void,
    private delay = 500,
  ) {
    this.key = `classplan-account-${uid}`
    this.load()
  }

  get status(): SyncStatus {
    if (this.failed) return 'error'
    if (!this.online) return 'connecting'
    return this.pending.size ? 'saving' : 'synced'
  }

  get hasUnsaved() {
    return this.pending.size > 0
  }

  change(changes: Changes) {
    if (!changes.size) return
    for (const [id, item] of changes) this.pending.set(id, item)
    this.refresh()
    clearTimeout(this.timer)
    this.timer = setTimeout(() => this.flush(), this.delay)
  }

  /**
   * Starts syncing. Plans made before signing in (`guest`) are added to the
   * account once, unless the account already has them.
   */
  connect(backend: Backend, guest: Data, onGuestAdded: () => void) {
    this.disconnect()
    this.backend = backend
    this.stopListening = backend.listen(
      (items) => {
        const first = !this.online
        this.remote = fromItems(items)
        this.online = true
        this.failed = false
        this.loaded = true
        if (first) {
          const known = toItems(this.remote)
          for (const [id, item] of toItems(guest)) {
            if (!known.has(id) && !this.pending.has(id)) this.pending.set(id, item)
          }
        }
        this.refresh()
        if (first) {
          if (!this.storageFailed) onGuestAdded()
          this.flush()
        }
      },
      () => {
        this.online = false
        this.failed = true
        this.notify()
      },
    )
  }

  disconnect() {
    clearTimeout(this.timer)
    this.stopListening()
    this.stopListening = () => {}
    this.backend = null
    this.online = false
    this.failed = false
    this.sent = new Map()
  }

  /** Removes this person's plans from the device. They stay online. */
  forget() {
    this.disconnect()
    this.storage.removeItem(this.key)
  }

  flush() {
    clearTimeout(this.timer)
    const backend = this.backend
    if (!backend) return
    const batch: Changes = new Map([...this.pending].filter(([id, item]) => this.sent.get(id) !== item))
    if (!batch.size) return
    for (const [id, item] of batch) this.sent.set(id, item)

    const settle = (saved: boolean) => {
      if (this.backend !== backend) return
      // Until the first online copy arrives, nothing else records what we saved.
      if (saved && !this.online) this.remote = apply(this.remote, batch)
      for (const [id, item] of batch) {
        // A newer edit may have replaced this one while it was being sent.
        if (saved && this.pending.get(id) === item) this.pending.delete(id)
        if (this.sent.get(id) === item) this.sent.delete(id)
      }
      this.failed = !saved
      this.refresh()
    }
    backend.commit(batch).then(
      () => settle(true),
      () => settle(false),
    )
  }

  private refresh() {
    this.data = apply(this.remote, this.pending)
    try {
      this.storage.setItem(this.key, JSON.stringify({ remote: this.remote, pending: [...this.pending] }))
      this.storageFailed = false
    } catch {
      this.storageFailed = true
    }
    this.notify()
  }

  private load() {
    try {
      const saved = JSON.parse(this.storage.getItem(this.key) ?? 'null')
      if (!saved || !isData(saved.remote) || !Array.isArray(saved.pending)) return
      this.remote = saved.remote
      this.pending = new Map(
        (saved.pending as [string, unknown][]).filter(
          (entry): entry is [string, Item | null] => entry[1] === null || isItem(entry[1]),
        ),
      )
      this.data = apply(this.remote, this.pending)
      this.loaded = true
    } catch {
      // Unreadable cache: the online copy will replace it.
    }
  }
}
