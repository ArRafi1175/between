import ICAL from 'ical.js'
import { minute, type Commitment } from './gap'

export function londonDate(value: string) {
  const naive = Date.parse(value+'Z')
  if (!Number.isFinite(naive)) return NaN
  const formatter = new Intl.DateTimeFormat('sv-SE', {
    timeZone:'Europe/London', year:'numeric', month:'2-digit', day:'2-digit',
    hour:'2-digit', minute:'2-digit', second:'2-digit', hourCycle:'h23',
  })
  const seconds = value.length===16 ? value+':00' : value
  return [naive-60*minute,naive].find(candidate=>formatter.format(candidate).replace(' ','T')===seconds)??NaN
}

export function importCalendar(source: string, previous: Commitment[]): Commitment[] {
  const root = new ICAL.Component(ICAL.parse(source))
  root.getAllSubcomponents('vtimezone').forEach(component=>ICAL.TimezoneService.register(component))
  const events = root.getAllSubcomponents('vevent').map(component=>new ICAL.Event(component))
  const cancelled = (event: ICAL.Event) => event.component.getFirstPropertyValue('status')==='CANCELLED'
  function timestamp(time: ICAL.Time) {
    if (time.zone===ICAL.Timezone.localTimezone) {
      return londonDate(time.isDate ? time.toString()+'T00:00' : time.toString())
    }
    return time.toJSDate().getTime()
  }
  const prefix = (uid: string) => `ics/${encodeURIComponent(uid)}/`
  const replaced = new Set(events.filter(event=>!event.isRecurrenceException()).map(event=>event.uid))
  const ids = new Map(previous.filter(row=>![...replaced].some(uid=>row.id.startsWith(prefix(uid)))).map(row=>[row.id,row]))
  function save(event: ICAL.Event, scheduled: ICAL.Time, start: ICAL.Time, end: ICAL.Time) {
    const id = prefix(event.uid)+timestamp(scheduled)
    if (cancelled(event)) { ids.delete(id); return }
    if (!start||!end) return
    const starts = timestamp(start), ends = timestamp(end)
    if (Number.isFinite(starts)&&ends>starts) {
      ids.set(id,{id,title:event.summary||'Imported commitment',start:starts,end:ends,place:previous.find(row=>row.id===id)?.place??'king'})
    }
  }
  for (const event of events) {
    if (event.isRecurrenceException()) {
      if (!replaced.has(event.uid)) {
        if (cancelled(event)) ids.delete(prefix(event.uid)+timestamp(event.recurrenceId))
        else save(event,event.recurrenceId,event.startDate,event.endDate)
      }
      continue
    }
    if (cancelled(event)||!event.startDate||!event.endDate) continue
    const skipped = new Set<number>()
    for (const exception of events.filter(item=>item.uid===event.uid&&item.isRecurrenceException())) {
      if (cancelled(exception)) skipped.add(timestamp(exception.recurrenceId))
      else event.relateException(exception)
    }
    if (!event.isRecurring()) {
      save(event,event.startDate,event.startDate,event.endDate)
      continue
    }
    const iterator = event.iterator()
    for(let count=0;count<100;count++){
      const date=iterator.next()
      if (!date) break
      if (skipped.has(timestamp(date))) continue
      const occurrence=event.getOccurrenceDetails(date)
      save(occurrence.item,date,occurrence.startDate,occurrence.endDate)
    }
  }
  return [...ids.values()]
}
