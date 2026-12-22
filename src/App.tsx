import { useEffect, useState } from 'react'
import { useStore } from './store'
import { ClassList } from './ClassList'
import { ClassPage } from './ClassPage'
import { PlanEditor } from './PlanEditor'
import { NameForm, Welcome } from './Welcome'

function useRoute() {
  const [hash, setHash] = useState(location.hash)
  useEffect(() => {
    const onChange = () => {
      setHash(location.hash)
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  const [, page = '', id = ''] = hash.split('/')
  return { page, id }
}

export function App() {
  const store = useStore()
  const { page, id } = useRoute()
  const { data, undo } = store
  const [renaming, setRenaming] = useState(false)
  const [signOutMessage, setSignOutMessage] = useState('')

  if (!store.ready) return null
  if (!store.signedIn)
    return (
      <main>
        <Welcome />
      </main>
    )

  // Only ask once the account has loaded, in case she gave her name on another device.
  const online = store.status === 'synced' || store.status === 'saving'
  const askName = renaming || (data.name === undefined && online)

  async function signOut() {
    setSignOutMessage(await store.signOut())
  }

  function saveName(name: string) {
    store.update((d) => ({ ...d, name }))
    setRenaming(false)
  }

  const plan = page === 'plan' ? data.plans.find((p) => p.id === id) : undefined
  const classId = plan ? plan.classId : page === 'class' ? id : ''
  const cls = data.classes.find((c) => c.id === classId)

  return (
    <>
      <main>
        <header className="top">
          {data.name && !askName && <p className="hello">Hello, {data.name}</p>}
          <button className="quiet" onClick={signOut}>
            Sign out
          </button>
        </header>
        {signOutMessage && (
          <p className="warning" role="alert">
            {signOutMessage}
          </p>
        )}
        {store.saveFailed && (
          <p className="warning" role="alert">
            Your latest changes aren't being saved in this browser. Go to My classes and download a
            backup before closing this page.
          </p>
        )}
        {askName ? (
          <NameForm initial={data.name ?? store.googleName.split(' ')[0]} onSave={saveName} />
        ) : !store.loaded ? (
          <p className="empty">
            {store.status === 'error'
              ? "Couldn't load your classes. Check your internet connection, then reload the page."
              : 'Loading your classes.'}
          </p>
        ) : cls && plan ? (
          <PlanEditor key={plan.id} store={store} cls={cls} plan={plan} />
        ) : cls ? (
          <ClassPage key={cls.id} store={store} cls={cls} />
        ) : (
          <ClassList store={store} onChangeName={() => setRenaming(true)} />
        )}
      </main>
      <div className="toast-area" role="status">
        {undo && (
          <div className="toast">
            <span>{undo.message}</span>
            <button onClick={store.runUndo}>Undo</button>
            <button onClick={store.dismissUndo} aria-label="Dismiss">
              ×
            </button>
          </div>
        )}
      </div>
    </>
  )
}
