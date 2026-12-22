import { useEffect, useState } from 'react'
import { useStore } from './store'
import { ClassList } from './ClassList'
import { ClassPage } from './ClassPage'
import { PlanEditor } from './PlanEditor'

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

  const plan = page === 'plan' ? data.plans.find((p) => p.id === id) : undefined
  const classId = plan ? plan.classId : page === 'class' ? id : ''
  const cls = data.classes.find((c) => c.id === classId)

  return (
    <>
      <main>
        {store.saveFailed && (
          <p className="warning" role="alert">
            Your latest changes aren't being saved in this browser. Go to My classes and download a
            backup before closing this page.
          </p>
        )}
        {cls && plan ? (
          <PlanEditor key={plan.id} store={store} cls={cls} plan={plan} />
        ) : cls ? (
          <ClassPage key={cls.id} store={store} cls={cls} />
        ) : (
          <ClassList store={store} />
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
