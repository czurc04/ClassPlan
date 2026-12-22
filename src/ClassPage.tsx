import { newId, type Store } from './store'
import { dateTitle, formatDate, today } from './dates'
import type { FitnessClass, Plan } from './types'

function copyOf(plan: Plan): Plan {
  return {
    ...plan,
    id: newId(),
    // A plan named after its date gets the new date; a custom name is kept.
    title:
      !plan.title || plan.title === dateTitle(plan.date)
        ? dateTitle(today())
        : `${plan.title} copy`,
    date: today(),
    groups: plan.groups.map((g) => ({
      ...g,
      id: newId(),
      exercises: g.exercises.map((e) => ({ ...e, id: newId() })),
    })),
  }
}

export function ClassPage({ store, cls }: { store: Store; cls: FitnessClass }) {
  const { data, update, updateWithUndo } = store
  const plans = data.plans
    .filter((p) => p.classId === cls.id)
    .sort((a, b) => b.date.localeCompare(a.date))

  const edit = (change: Partial<FitnessClass>) =>
    update((d) => ({
      ...d,
      classes: d.classes.map((c) => (c.id === cls.id ? { ...c, ...change } : c)),
    }))

  function open(plan: Plan) {
    update((d) => ({ ...d, plans: [...d.plans, plan] }))
    location.hash = `#/plan/${plan.id}`
  }

  function removeClass() {
    updateWithUndo(`Deleted ${cls.name || 'class'} and its plans.`, (d) => ({
      ...d,
      classes: d.classes.filter((c) => c.id !== cls.id),
      plans: d.plans.filter((p) => p.classId !== cls.id),
    }))
    location.hash = '#/'
  }

  return (
    <>
      <nav>
        <a href="#/">My classes</a>
      </nav>
      <h1 className="sr-only">{cls.name}</h1>
      <input
        className="title"
        aria-label="Class name"
        placeholder="Class name"
        value={cls.name}
        onChange={(e) => edit({ name: e.target.value })}
      />
      <div className="meta">
        <label>
          <input
            className="short"
            type="number"
            min="0"
            value={cls.minutes || ''}
            onChange={(e) => edit({ minutes: Math.max(0, Number(e.target.value)) })}
          />{' '}
          minute class
        </label>
        <button
          className="primary"
          onClick={() => open({ id: newId(), classId: cls.id, title: dateTitle(today()), date: today(), groups: [] })}
        >
          New plan
        </button>
      </div>

      {plans.length === 0 && <p className="empty">No plans for this class yet.</p>}
      <ul className="index plans">
        {plans.map((p) => (
          <li key={p.id}>
            <a href={`#/plan/${p.id}`}>
              <span className="index-name">{p.title || 'Untitled plan'}</span>
              <span className="label">{formatDate(p.date)}</span>
              <span className="summary">
                {p.groups.map((g) => g.name).join(', ') || 'Nothing added yet'}
              </span>
            </a>
            <div className="actions">
              <button
                className="quiet"
                aria-label={`Copy ${p.title || 'untitled plan'}`}
                onClick={() => open(copyOf(p))}
              >
                Copy
              </button>
              <button
                className="quiet"
                aria-label={`Delete ${p.title || 'untitled plan'}`}
                onClick={() =>
                  updateWithUndo('Plan deleted.', (d) => ({
                    ...d,
                    plans: d.plans.filter((x) => x.id !== p.id),
                  }))
                }
              >
                Delete
              </button>
            </div>
          </li>
        ))}
      </ul>
      <footer>
        <button className="quiet" onClick={removeClass}>
          Delete this class
        </button>
      </footer>
    </>
  )
}
