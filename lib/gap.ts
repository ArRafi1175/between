export type Place = 'library' | 'dreadnought' | 'king' | 'anne' | 'park'
export type Commitment = { id: string; title: string; start: number; end: number; place: Place }
export type Activity = {
  id: string; title: string; detail: string; place: Place; duration: number; kind: string;
  tags: string[]; capacity: number; min: number; members: string[]; expires: number;
  start?: number; stock?: number; owner?: string; waitlist?: string[]
}
export const minute = 60_000
const distances: Record<Place, number[]> = {
  library: [0, 3, 7, 9, 8], dreadnought: [3, 0, 4, 6, 9],
  king: [7, 4, 0, 3, 11], anne: [9, 6, 3, 0, 13], park: [8, 9, 11, 13, 0],
}
export const places = {
  library: 'Stockwell Street Library', dreadnought: 'Dreadnought Building',
  king: 'King William Building', anne: 'Queen Anne Court', park: 'Greenwich Park',
}
export const walk = (a: Place, b: Place) => distances[a][Object.keys(places).indexOf(b)]
export function gap(now: number, commitments: Commitment[], available?: number) {
  const current = commitments.filter(c => c.start <= now && now < c.end).sort((a,b) => b.end-a.end)[0]
  const next = commitments.filter(c => c.start > now).sort((a,b) => a.start-b.start)[0]
  const end = Math.min(next?.start ?? Infinity, available === undefined ? Infinity : now + available * minute)
  return { current, next, end, minutes: current ? 0 : Number.isFinite(end) ? Math.floor((end-now)/minute) : 0 }
}
export function recommend(now: number, commitments: Commitment[], activities: Activity[], options: {
  origin: Place; buffer: number; available?: number; interests: string[]; filters: string[]; maxWalk: number
}) {
  const window = gap(now, commitments, options.available)
  if (!window.minutes) return []
  return activities.flatMap(activity => {
    const outbound = walk(options.origin, activity.place)
    const onward = window.next ? walk(activity.place, window.next.place) : 0
    const arrival = now + outbound * minute
    const start = activity.start ?? arrival
    const finish = start + activity.duration * minute
    const leave = window.end - (onward + options.buffer) * minute
    if (activity.expires <= start || activity.members.length >= activity.capacity || activity.stock === 0 ||
      start < arrival || finish > leave || outbound > options.maxWalk ||
      options.filters.some(filter => !activity.tags.includes(filter)) ||
      commitments.some(c => now < c.end && c.start < finish + (onward + options.buffer)*minute)) return []
    const timeFit = (finish - now + (onward + options.buffer)*minute) / (window.end-now)
    const interestFit = Number(activity.tags.some(tag => options.interests.includes(tag)))
    const freshness = Math.min(1, (activity.expires-now)/(120*minute))
    const availability = (activity.capacity-activity.members.length)/activity.capacity
    const score = timeFit*.30 + interestFit*.20 + (1-outbound/15)*.15 +
      (freshness+availability)*.075 + (options.filters.length ? 1 : .5)*.10 + .10
    return [{ activity, outbound, onward, leave, start, finish, score }]
  }).sort((a,b) => b.score-a.score || a.activity.id.localeCompare(b.activity.id))
}
export function clock(at: number) {
  return new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit' }).format(at)
}
export function duration(minutes: number) {
  return minutes >= 60 ? `${Math.floor(minutes / 60)}h ${minutes % 60}m` : `${minutes}m`
}
