import { useState, type FormEvent } from 'react'
import { newId, type Store } from './store'
import { dateTitle, formatDate } from './dates'
import { GROUP_NAMES } from './exercises'
import { GroupCard } from './GroupCard'
import type { FitnessClass, Group, Plan } from './types'

export function move<T>(list: T[], from: number, by: number): T[] {
  const next = [...list]
  const [item] = next.splice(from, 1)
  next.splice(from + by, 0, item)
  return next
}

export function PlanEditor({ store, cls, plan }: { store: Store; cls: FitnessClass; plan: Plan }) {
  const [custom, setCustom] = useState('')
  const total = plan.groups.reduce((sum, g) => sum + g.minutes, 0)
  const left = cls.minutes - total

  const change = (fn: (p: Plan) => Plan) => (d: Store['data']) => ({
    ...d,
    plans: d.plans.map((p) => (p.id === plan.id ? fn(p) : p)),
  })
  const edit = (fn: (p: Plan) => Plan) => store.update(change(fn))

  const addGroup = (name: string) =>
    edit((p) => ({
      ...p,
      groups: [...p.groups, { id: newId(), name, minutes: 5, song: null, exercises: [] }],
    }))

  function addCustom(e: FormEvent) {
    e.preventDefault()
    if (!custom.trim()) return
    addGroup(custom.trim())
    setCustom('')
  }

  const withGroup = (id: string, fn: (g: Group) => Group) => (p: Plan) => ({
    ...p,
    groups: p.groups.map((g) => (g.id === id ? fn(g) : g)),
  })

  return (
    <>
      <div className="screen">
        <nav>
          <a href="#/">My classes</a>
          <span aria-hidden="true">/</span>
          <a href={`#/class/${cls.id}`}>{cls.name || 'Untitled class'}</a>
        </nav>
        <h1 className="sr-only">{plan.title || 'Untitled plan'}</h1>
        <input
          className="title"
          aria-label="Plan name"
          placeholder="Name this plan"
          value={plan.title}
          onChange={(e) => edit((p) => ({ ...p, title: e.target.value }))}
        />
        <div className="meta">
          <input
            type="date"
            aria-label="Class date"
            value={plan.date}
            onChange={(e) => {
              const date = e.target.value
              // Keep a date name in step with the date, but leave custom names alone.
              edit((p) => ({
                ...p,
                date,
                title: date && (!p.title || p.title === dateTitle(p.date)) ? dateTitle(date) : p.title,
              }))
            }}
          />
          <p className="total">
            <strong>{total} min</strong> planned
            {cls.minutes > 0 &&
              (left > 0 ? `, ${left} left` : left < 0 ? `, ${-left} over` : ', full class')}
          </p>
          <button className="primary" onClick={() => window.print()}>
            Print
          </button>
        </div>

        {plan.groups.map((g, i) => (
          <GroupCard
            key={g.id}
            group={g}
            isFirst={i === 0}
            isLast={i === plan.groups.length - 1}
            onEdit={(fn) => edit(withGroup(g.id, fn))}
            onRemoveExercise={(exerciseId) =>
              store.updateWithUndo(
                'Exercise removed.',
                change(
                  withGroup(g.id, (x) => ({
                    ...x,
                    exercises: x.exercises.filter((e) => e.id !== exerciseId),
                  })),
                ),
              )
            }
            onMove={(by) => edit((p) => ({ ...p, groups: move(p.groups, i, by) }))}
            onRemove={() =>
              store.updateWithUndo(
                `${g.name || 'Group'} removed.`,
                change((p) => ({ ...p, groups: p.groups.filter((x) => x.id !== g.id) })),
              )
            }
          />
        ))}

        <section className="add-group">
          <h2>{plan.groups.length ? 'add another group' : 'what are you working?'}</h2>
          <div className="chips">
            {GROUP_NAMES.map((name) => (
              <button key={name} onClick={() => addGroup(name)}>
                {name}
              </button>
            ))}
          </div>
          <form className="inline-form" onSubmit={addCustom}>
            <input
              aria-label="Custom group name"
              placeholder="Or type your own"
              value={custom}
              onChange={(e) => setCustom(e.target.value)}
            />
            <button className="quiet">Add group</button>
          </form>
        </section>
      </div>
      <PrintSheet cls={cls} plan={plan} total={total} />
    </>
  )
}

/** Hidden on screen; this is the only thing that prints. */
function PrintSheet({ cls, plan, total }: { cls: FitnessClass; plan: Plan; total: number }) {
  return (
    <article className="print-sheet" aria-hidden="true">
      <h1>{plan.title || cls.name}</h1>
      <p>
        {cls.name} · {formatDate(plan.date)} · {total} min
      </p>
      {plan.groups.map((g) => (
        <section key={g.id}>
          <h2>
            {g.name} <small>{g.minutes} min</small>
          </h2>
          {g.song && <p>♪ {g.song.title}</p>}
          <table>
            <tbody>
              {g.exercises.map((e) => (
                <tr key={e.id}>
                  <th scope="row">{e.name}</th>
                  <td>{[e.sets && `${e.sets} sets`, /^\d+$/.test(e.reps) ? `${e.reps} reps` : e.reps].filter(Boolean).join(' × ')}</td>
                  <td>{e.weight}</td>
                  <td>{e.notes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ))}
    </article>
  )
}
