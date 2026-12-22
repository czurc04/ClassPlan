export type Exercise = {
  id: string
  name: string
  sets: string
  /** Free text, so "12", "10 each side" and "30 sec" all work. */
  reps: string
  weight: string
  notes: string
}

export type Song = {
  title: string
  /** Set when the song came from a Spotify link, e.g. "track/abc123". */
  spotify?: string
}

/** One block of a plan: a muscle group, its exercises and its song. */
export type Group = {
  id: string
  name: string
  minutes: number
  song: Song | null
  exercises: Exercise[]
}

export type Plan = {
  id: string
  classId: string
  title: string
  /** YYYY-MM-DD, or empty */
  date: string
  groups: Group[]
}

export type FitnessClass = {
  id: string
  name: string
  minutes: number
}

export type Data = {
  version: 1
  /** Her first name, for the greeting. Missing until she has given it. */
  name?: string
  classes: FitnessClass[]
  plans: Plan[]
}
