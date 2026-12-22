import { useState, type ChangeEvent, type FormEvent } from 'react'
import { parseData } from './data'
import { deleteClass, newId, type Store } from './store'
import { today } from './dates'

const STATUS = {
  connecting: 'Not connected yet. Changes are saved on this device and will sync later.',
  saving: "Changes are saved on this device and will sync when you're online.",
  synced: 'Synced. Your plans show up anywhere you sign in.',
  error: "Couldn't sync. Changes are saved on this device. Reload the page to try again.",
}

export function ClassList({ store, onChangeName }: { store: Store; onChangeName: () => void }) {
  const { data, update, updateWithUndo } = store
  const [name, setName] = useState('')
  const [minutes, setMinutes] = useState('45')
  const [restoreError, setRestoreError] = useState('')

  // Alphabetical, so every device shows the same order.
  const classes = [...data.classes].sort((a, b) => a.name.localeCompare(b.name))

  function addClass(e: FormEvent) {
    e.preventDefault()
    if (!name.trim()) return
    const cls = { id: newId(), name: name.trim(), minutes: Number(minutes) || 0 }
    update((d) => ({ ...d, classes: [...d.classes, cls] }))
    setName('')
  }

  function downloadBackup() {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
    )
    const link = document.createElement('a')
    link.href = url
    link.download = `classplan-backup-${today()}.json`
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  async function restore(e: ChangeEvent<HTMLInputElement>) {
    const input = e.target
    const file = input.files?.[0]
    if (!file) return
    const restored = parseData(await file.text())
    input.value = ''
    if (!restored) {
      setRestoreError("That file isn't a ClassPlan backup. Your plans haven't changed.")
      return
    }
    setRestoreError('')
    updateWithUndo('Backup restored. It replaced what was here.', (d) => ({ ...restored, name: d.name }))
  }

  return (
    <>
      <h1 className="hero">
        <svg viewBox="0 0 680 190" role="img" aria-label="My classes">
          <path id="arc" d="M 212 158 Q 430 40 690 170" fill="none" />
          <text x="0" y="120">my</text>
          <text>
            <textPath href="#arc">classes</textPath>
          </text>
        </svg>
      </h1>

      {data.classes.length === 0 && (
        <p className="empty">Add the first class you teach, then start planning it.</p>
      )}

      <ul className="index">
        {classes.map((c) => {
          const count = data.plans.filter((p) => p.classId === c.id).length
          return (
            <li key={c.id}>
              <a href={`#/class/${c.id}`}>
                <span className="index-name">{c.name || 'Untitled class'}</span>
                <span className="label">
                  {c.minutes > 0 && `${c.minutes} min · `}
                  {count === 1 ? '1 plan' : `${count} plans`}
                </span>
              </a>
              <button
                className="quiet"
                aria-label={`Delete ${c.name || 'untitled class'}`}
                onClick={() => deleteClass(store, c)}
              >
                Delete
              </button>
            </li>
          )
        })}
      </ul>

      <form className="add-class" onSubmit={addClass}>
        <label className="grow">
          <span className="label">New class</span>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Class name" />
        </label>
        <label>
          <span className="label">Minutes</span>
          <input
            className="short"
            type="number"
            min="0"
            value={minutes}
            onChange={(e) => setMinutes(e.target.value)}
          />
        </label>
        <button className="primary">Add class</button>
      </form>

      <footer>
        <p className="sync">
          {STATUS[store.status]}
          {store.email && <span className="account">{store.email}</span>}
        </p>
        <div className="actions">
          <button className="quiet" onClick={onChangeName}>
            Change name
          </button>
          <button className="quiet" onClick={downloadBackup}>
            Download backup
          </button>
          <label className="quiet file">
            Restore backup
            <input type="file" accept="application/json,.json" onChange={restore} />
          </label>
        </div>
        {restoreError && <p role="alert">{restoreError}</p>}
      </footer>
    </>
  )
}
