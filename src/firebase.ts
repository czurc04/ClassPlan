import { initializeApp } from 'firebase/app'
import {
  GoogleAuthProvider,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth'
import { collection, doc, initializeFirestore, onSnapshot, writeBatch } from 'firebase/firestore'
import { isItem, type Item } from './data'
import type { Backend } from './account'

// These values identify the project and are meant to be public.
// firestore.rules is what keeps each person's plans private.
const app = initializeApp({
  apiKey: 'AIzaSyBApdTD9lPZDxp-nl8rd_ox8OS_8UtSXyM',
  authDomain: 'classplan-9a90d.firebaseapp.com',
  projectId: 'classplan-9a90d',
  storageBucket: 'classplan-9a90d.firebasestorage.app',
  messagingSenderId: '722208508750',
  appId: '1:722208508750:web:3799f6f719bc4d54cc2c1f',
})
const auth = getAuth(app)
const db = initializeFirestore(app, { ignoreUndefinedProperties: true })

export const watchUser = (onUser: (user: User | null) => void) => onAuthStateChanged(auth, onUser)
export const signOut = () => firebaseSignOut(auth)

/** Returns a message to show if sign-in failed, or '' if it worked or was cancelled. */
export async function signIn(): Promise<string> {
  const provider = new GoogleAuthProvider()
  provider.setCustomParameters({ prompt: 'select_account' })
  try {
    await signInWithPopup(auth, provider)
    return ''
  } catch (error) {
    const code = (error as { code?: string }).code
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return ''
    if (code === 'auth/popup-blocked')
      return 'Your browser blocked the sign-in window. Allow pop-ups for this site, then try again.'
    if (code === 'auth/network-request-failed')
      return "Can't reach Google right now. Check your internet connection, then try again."
    return `Sign-in didn't work. Try again in a moment. (${code ?? 'unknown error'})`
  }
}

const BATCH_LIMIT = 400

export function backendFor(uid: string): Backend {
  const items = collection(db, 'users', uid, 'items')
  return {
    listen(onItems, onError) {
      let reachedServer = false
      return onSnapshot(
        items,
        { includeMetadataChanges: true },
        (snapshot) => {
          // Before the server answers, an empty result only means "not known yet".
          if (!snapshot.metadata.fromCache) reachedServer = true
          if (reachedServer) onItems(snapshot.docs.map((d) => d.data()).filter(isItem) as Item[])
        },
        onError,
      )
    },
    async commit(changes) {
      const entries = [...changes]
      for (let i = 0; i < entries.length; i += BATCH_LIMIT) {
        const batch = writeBatch(db)
        for (const [id, item] of entries.slice(i, i + BATCH_LIMIT)) {
          if (item) batch.set(doc(items, id), item)
          else batch.delete(doc(items, id))
        }
        await batch.commit()
      }
    },
  }
}
