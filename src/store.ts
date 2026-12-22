import { useCallback, useEffect, useReducer, useRef, useState } from 'react'
import { Account } from './account'
import { EMPTY, apply, diff, parseData, type Changes } from './data'
import { backendFor, signOut as endSession, watchUser } from './firebase'
import type { Data, FitnessClass } from './types'

/** Plans made before the app had accounts. They move into the account at sign-in. */
const GUEST_KEY = 'classplan'
/** Who was signed in last, so their plans show at once, even offline. */
const USER_KEY = 'classplan-user'

export const newId = () => crypto.randomUUID()

const loadGuest = (): Data => parseData(localStorage.getItem(GUEST_KEY) ?? '') ?? EMPTY

type Undo = { message: string; changes: Changes }

export function useStore() {
  const [, redraw] = useReducer((n: number) => n + 1, 0)
  const [account, setAccount] = useState<Account | null>(() => {
    const uid = localStorage.getItem(USER_KEY)
    return uid ? new Account(uid, localStorage, redraw) : null
  })
  /** False until we know whether someone is signed in. */
  const [ready, setReady] = useState(account !== null)
  const [user, setUser] = useState({ email: '', googleName: '' })
  const [undo, setUndo] = useState<Undo | null>(null)
  const accountRef = useRef(account)

  useEffect(() => {
    const show = (next: Account | null) => {
      if (accountRef.current !== next) {
        accountRef.current?.disconnect()
        setUndo(null)
      }
      accountRef.current = next
      setAccount(next)
      setReady(true)
    }
    const stopWatching = watchUser((person) => {
      setUser({ email: person?.email ?? '', googleName: person?.displayName ?? '' })
      if (!person) {
        localStorage.removeItem(USER_KEY)
        show(null)
        return
      }
      localStorage.setItem(USER_KEY, person.uid)
      const current = accountRef.current
      const next = current?.uid === person.uid ? current : new Account(person.uid, localStorage, redraw)
      show(next)
      const guest = loadGuest()
      next.connect(backendFor(person.uid), guest, () => {
        if (!guest.classes.length && !guest.plans.length) return
        // They belong to the account now. Keep one spare copy, just in case.
        localStorage.setItem(`${GUEST_KEY}-before-sync`, JSON.stringify(guest))
        localStorage.removeItem(GUEST_KEY)
      })
    })
    return () => {
      stopWatching()
      accountRef.current?.disconnect()
    }
  }, [])

  const data = account ? account.data : EMPTY

  const change = useCallback(
    (fn: (d: Data) => Data) => account?.change(diff(account.data, fn(account.data))),
    [account],
  )

  const update = useCallback(
    (fn: (d: Data) => Data) => {
      setUndo(null)
      change(fn)
    },
    [change],
  )

  /** Like update, but offers an Undo until the next change. */
  const updateWithUndo = useCallback(
    (message: string, fn: (d: Data) => Data) => {
      setUndo({ message, changes: diff(fn(data), data) })
      change(fn)
    },
    [change, data],
  )

  const runUndo = () => {
    if (undo) change((d) => apply(d, undo.changes))
    setUndo(null)
  }

  /** Returns a message if signing out now would lose changes, otherwise ''. */
  async function signOut(): Promise<string> {
    if (account?.hasUnsaved) {
      account.flush()
      return "Some changes haven't synced yet. Connect to the internet, wait for Synced, then sign out."
    }
    account?.forget()
    localStorage.removeItem(`${GUEST_KEY}-before-sync`)
    await endSession()
    return ''
  }

  return {
    data,
    update,
    updateWithUndo,
    undo,
    runUndo,
    dismissUndo: () => setUndo(null),
    ready,
    signedIn: account !== null,
    loaded: account?.loaded ?? false,
    status: account?.status ?? 'connecting',
    saveFailed: account?.storageFailed ?? false,
    ...user,
    signOut,
  }
}

export type Store = ReturnType<typeof useStore>

export function deleteClass(store: Store, cls: FitnessClass) {
  const count = store.data.plans.filter((p) => p.classId === cls.id).length
  const plans = count === 0 ? '' : count === 1 ? ' and its plan' : ` and its ${count} plans`
  store.updateWithUndo(`Deleted ${cls.name || 'class'}${plans}.`, (d) => ({
    ...d,
    classes: d.classes.filter((c) => c.id !== cls.id),
    plans: d.plans.filter((p) => p.classId !== cls.id),
  }))
}
