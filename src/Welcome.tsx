import { useState, type FormEvent } from 'react'
import { signIn } from './firebase'

export function Welcome() {
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  async function start() {
    setBusy(true)
    setMessage(await signIn())
    setBusy(false)
  }

  return (
    <div className="welcome">
      <h1>ClassPlan</h1>
      <p>Plan your classes in one place, and see them on your computer and your phone.</p>
      <button className="primary" disabled={busy} onClick={start}>
        Continue with Google
      </button>
      {message && <p role="alert">{message}</p>}
    </div>
  )
}

export function NameForm({ initial, onSave }: { initial: string; onSave: (name: string) => void }) {
  const [name, setName] = useState(initial)

  function submit(e: FormEvent) {
    e.preventDefault()
    if (name.trim()) onSave(name.trim())
  }

  return (
    <div className="welcome">
      <h1>hello!</h1>
      <form onSubmit={submit}>
        <label className="grow">
          <span className="label">What's your first name?</span>
          <input
            autoFocus
            autoComplete="given-name"
            maxLength={40}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <button className="primary">Save</button>
      </form>
    </div>
  )
}
