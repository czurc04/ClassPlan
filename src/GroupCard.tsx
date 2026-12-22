import { useId, useState, type FormEvent } from 'react'
import { newId } from './store'
import { SUGGESTIONS } from './exercises'
import { SongPicker } from './SongPicker'
import { move } from './PlanEditor'
import type { Exercise, Group } from './types'

type Props = {
  group: Group
  isFirst: boolean
  isLast: boolean
  onEdit: (fn: (g: Group) => Group) => void
  onMove: (by: number) => void
  onRemove: () => void
  onRemoveExercise: (id: string) => void
}

const FIELDS: { key: 'sets' | 'reps' | 'weight' | 'notes'; label: string; hint: string }[] = [
  { key: 'sets', label: 'Sets', hint: '–' },
  { key: 'reps', label: 'Reps', hint: '–' },
  { key: 'weight', label: 'Weight', hint: '–' },
  { key: 'notes', label: 'Notes', hint: 'Cues, options' },
]

export function GroupCard({ group, isFirst, isLast, onEdit, onMove, onRemove, onRemoveExercise }: Props) {
  const [name, setName] = useState('')
  const listId = useId()

  function addExercise(e: FormEvent) {
    e.preventDefault()
    if (!name.trim()) return
    const exercise: Exercise = { id: newId(), name: name.trim(), sets: '', reps: '', weight: '', notes: '' }
    onEdit((g) => ({ ...g, exercises: [...g.exercises, exercise] }))
    setName('')
  }

  const editExercise = (id: string, change: Partial<Exercise>) =>
    onEdit((g) => ({
      ...g,
      exercises: g.exercises.map((e) => (e.id === id ? { ...e, ...change } : e)),
    }))

  return (
    <section className="group">
      <header>
        <input
          className="group-name"
          aria-label="Group name"
          value={group.name}
          onChange={(e) => onEdit((g) => ({ ...g, name: e.target.value }))}
        />
        <label className="minutes">
          <input
            className="short"
            type="number"
            min="0"
            value={group.minutes || ''}
            onChange={(e) => {
              const minutes = Math.max(0, Number(e.target.value))
              onEdit((g) => ({ ...g, minutes }))
            }}
          />{' '}
          min
        </label>
        <div className="icons">
          <button disabled={isFirst} onClick={() => onMove(-1)} aria-label={`Move ${group.name} up`}>↑</button>
          <button disabled={isLast} onClick={() => onMove(1)} aria-label={`Move ${group.name} down`}>↓</button>
          <button onClick={onRemove} aria-label={`Remove ${group.name}`}>×</button>
        </div>
      </header>

      <SongPicker song={group.song} onChange={(song) => onEdit((g) => ({ ...g, song }))} />

      {group.exercises.length > 0 && (
        <div className="row head" aria-hidden="true">
          <span>Exercise</span>
          {FIELDS.map((f) => (
            <span key={f.key}>{f.label}</span>
          ))}
        </div>
      )}
      {group.exercises.map((ex, i) => (
        <div className="row" key={ex.id}>
          <input
            className="exercise-name"
            aria-label="Exercise"
            value={ex.name}
            onChange={(e) => editExercise(ex.id, { name: e.target.value })}
          />
          {FIELDS.map((f) => (
            <label key={f.key} className={f.key}>
              <span className="label">{f.label}</span>
              <input
                aria-label={`${f.label} for ${ex.name}`}
                placeholder={f.hint}
                value={ex[f.key]}
                onChange={(e) => editExercise(ex.id, { [f.key]: e.target.value })}
              />
            </label>
          ))}
          <div className="icons">
            <button
              disabled={i === 0}
              aria-label={`Move ${ex.name} up`}
              onClick={() => onEdit((g) => ({ ...g, exercises: move(g.exercises, i, -1) }))}
            >
              ↑
            </button>
            <button
              disabled={i === group.exercises.length - 1}
              aria-label={`Move ${ex.name} down`}
              onClick={() => onEdit((g) => ({ ...g, exercises: move(g.exercises, i, 1) }))}
            >
              ↓
            </button>
            <button aria-label={`Remove ${ex.name}`} onClick={() => onRemoveExercise(ex.id)}>×</button>
          </div>
        </div>
      ))}

      <form className="inline-form" onSubmit={addExercise}>
        <input
          aria-label={`Add an exercise to ${group.name}`}
          placeholder="Add an exercise"
          list={listId}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <datalist id={listId}>
          {(SUGGESTIONS[group.name] ?? Object.values(SUGGESTIONS).flat()).map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
        <button className="quiet">Add</button>
      </form>
    </section>
  )
}
