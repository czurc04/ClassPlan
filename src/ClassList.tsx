import { useState, type ChangeEvent, type FormEvent } from 'react'
import { newId, parseData, type Store } from './store'
import { today } from './dates'

export function ClassList({ store }: { store: Store }) {
  const { data, update, updateWithUndo } = store
  const [name, setName] = useState('')
  const [minutes, setMinutes] = useState('45')
  const [restoreError, setRestoreError] = useState('')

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
    updateWithUndo('Backup restored. It replaced what was here.', () => restored)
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
        {data.classes.map((c) => {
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
        <p>Plans are saved in this browser, on this computer.</p>
        <div className="actions">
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
