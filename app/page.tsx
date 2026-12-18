'use client'
import { useEffect, useState, type FormEvent } from 'react'
import { ArrowDownRight, ArrowRight, Bell, Clock3, Compass, MapPin, Plus, Users, UserRound } from 'lucide-react'
import ICAL from 'ical.js'
import { clock, duration, gap, minute, places, recommend, walk, type Activity, type Place } from '../lib/gap'
import { initialClock, kinds, localRepository, profiles, reserve, seed, sweep, toggleJoin, type Data, type Repository } from '../lib/demo'

const tabs = [{name:'Now',icon:Clock3},{name:'Map',icon:Compass},{name:'Create',icon:Plus},{name:'Connect',icon:Users},{name:'Me',icon:UserRound}]
const lengths = [15,30,60,120]
const filters = ['Quiet','Accessible','Social','Free']
const facilityDetails: Record<Place,string> = {
  library:'Study space, computers and printing. Check the library’s current opening hours.',
  dreadnought:'Student Wellbeing Service reception, ground floor. Check locally for food, microwaves and charging.',
  king:'Teaching building. Step-free entrance and charging details to verify.',
  anne:'Teaching building. Prayer space and accessible facilities to verify.',
  park:'Public green space. Check current gate opening times before walking.',
}
const hours = 'https://libcal.gre.ac.uk/hours'
const meetingSelect = <>{Object.entries(places).map(([id,name]) => <option key={id} value={id}>{name}</option>)}</>
let local: Repository | undefined

export default function Home() {
  const [data,setData] = useState<Data>()
  const [tab,setTab] = useState('Landing')
  const [user,setUser] = useState('Rafi')
  const [now,setNow] = useState(initialClock)
  const [live,setLive] = useState(false)
  const [available,setAvailable] = useState<number>()
  const [preview,setPreview] = useState(90)
  const [origin,setOrigin] = useState<Place>('dreadnought')
  const [mapPlace,setMapPlace] = useState<Place>('library')
  const [buffer,setBuffer] = useState(5)
  const [maxWalk,setMaxWalk] = useState(15)
  const [selected,setSelected] = useState<string[]>([])
  const [status,setStatus] = useState('')
  const [query,setQuery] = useState('')
  const [detail,setDetail] = useState('')
  const [editing,setEditing] = useState<Activity>()
  const [reminder,setReminder] = useState<number>()
  const [online,setOnline] = useState(true)

  useEffect(() => {
    document.documentElement.classList.toggle('dark',localStorage.getItem('between-theme')==='dark')
    if ('serviceWorker' in navigator) void navigator.serviceWorker.register('/sw.js').catch(() => {})
    local ??= localRepository()
    const refresh = () => void local!.read().then(setData).catch(() => setStatus('Local storage is unavailable. Check browser permissions.'))
    const network = () => setOnline(navigator.onLine)
    network()
    refresh()
    const unsubscribe = local.watch(refresh)
    window.addEventListener('online',network)
    window.addEventListener('offline',network)
    return () => { unsubscribe(); window.removeEventListener('online',network); window.removeEventListener('offline',network) }
  },[])
  useEffect(() => {
    if (!live) return
    const ticker = window.setInterval(() => setNow(value => value+1000),1000)
    return () => window.clearInterval(ticker)
  },[live])
  useEffect(() => {
    if (reminder === undefined || now < reminder) return
    const delivery = window.setTimeout(() => {
      setStatus('Departure reminder: leave for your next commitment.')
      if ('Notification' in window && Notification.permission === 'granted' && document.hidden) {
        new Notification('BETWEEN', {body:'Time to leave for your next commitment.'})
      }
      setReminder(undefined)
    },0)
    return () => window.clearTimeout(delivery)
  },[now,reminder])
  const expiredReservation = data?.reservations.some(row => !row.collected && row.until <= now)
  useEffect(() => {
    if (expiredReservation) void local?.update(draft => sweep(draft,now)).then(setData).catch(() => setStatus('Could not restore expired reservations.'))
  },[expiredReservation,now])
  async function update(change: (draft: Data) => void, message: string) {
    try { setData(await local!.update(change)); setStatus(message); return true }
    catch(error) { setStatus(error instanceof Error ? error.message : 'Could not save this change. Try again.'); return false }
  }
  function go(view: string) { setTab(view); setDetail(''); setQuery(''); setStatus(''); window.scrollTo(0,0) }
  function reset() {
    void update(draft => Object.assign(draft, seed()),'Demo reset.')
    setUser('Rafi'); setNow(initialClock); setAvailable(undefined); setLive(false); setDetail(''); setSelected([]); setOrigin('dreadnought'); setBuffer(5); setMaxWalk(15); setReminder(undefined)
  }
  const profile = data?.profiles[user]
  const schedule = data?.schedules[user] ?? []
  const windowInfo = gap(now,schedule,available)
  const {next,current,minutes} = windowInfo
  const directDeparture = next ? next.start-(walk(origin,next.place)+buffer)*minute : undefined
  const interests = profile?.interests.split(',').map(value => value.trim().toLowerCase()) ?? []
  const recommendations = recommend(now,schedule,data?.activities ?? [],{origin,available,buffer,interests,filters:selected,maxWalk})
  const previewSuggestions = recommend(initialClock,seed().schedules.Rafi,seed().activities,{origin:'dreadnought',available:preview,buffer:5,interests:['photography','coding','hackathons'],filters:[],maxWalk:15})
  const search = (value: string) => value.toLowerCase().includes(query.toLowerCase())

  function activityCard(activity: Activity, fit?: typeof recommendations[number]) {
    const joined = activity.members.includes(user)
    const queued = activity.waitlist?.includes(user)
    const confirmed = activity.members.length >= activity.min
    const reservation = data?.reservations.find(row => row.activity===activity.id && row.user===user && (row.collected || row.until>now))
    const visible = activity.expires > now
    return <article className="activity" key={activity.id}>
      <div className="row meta"><span className="pill">{activity.kind}</span><span>{duration(activity.duration)}</span></div>
      <h3>{activity.title}</h3>
      <p className="place"><MapPin size={15}/>{places[activity.place]}</p>
      <p>{activity.detail}</p>
      {fit && <details><summary>{fit.outbound ? `${fit.outbound} min walk` : 'At your starting point'} · leave by {clock(fit.leave)}</summary>
        <p>Estimated arrival for the activity at {clock(now+fit.outbound*minute)}. Start {clock(fit.start)}, finish {clock(fit.finish)}. Allow {fit.onward} min onward walking and {buffer} min buffer.</p>
      </details>}
      <p className="mono">{!visible ? 'Expired' : activity.stock !== undefined ? `${activity.stock} remaining` : `${activity.members.length}/${activity.capacity} joined${activity.min>1 ? confirmed ? ' · Confirmed' : ` · ${activity.min-activity.members.length} to unlock` : ''}`}</p>
      <div className="actions">
      {visible && activity.stock !== undefined && (reservation ? reservation.collected ? <span>Collected</span> : <>
        <span>Reserved until {clock(reservation.until)}</span>
        <button onClick={() => void update(draft => {
          const held = draft.reservations.find(row => row.activity===activity.id && row.user===user && row.until>now)
          if (!held) throw Error('Reservation expired.')
          held.collected = true
        },'Collection recorded.')}>Mark collected</button>
      </> : <button className="primary" disabled={!activity.stock} onClick={() => void update(draft => reserve(draft,activity.id,user,now),'Reserved for up to 15 minutes.')}>Reserve</button>)}
      {visible && activity.stock === undefined && ['Study','Teammate','Activity','Help'].includes(activity.kind) && <button className={joined?'':'primary'} onClick={() => void update(draft => toggleJoin(draft,activity.id,user,now),'Participation updated.')}>{joined?'Leave':queued?'Leave waitlist':activity.members.length>=activity.capacity?'Join waitlist':'Join'}</button>}
      {visible && joined && confirmed && <button onClick={() => setDetail(detail===activity.id?'':activity.id)}>Group chat</button>}
      {visible && activity.owner===user && <><button onClick={() => {setEditing(activity);go('Create')}}>Edit</button><button onClick={() => void update(draft => {const row=draft.activities.find(item=>item.id===activity.id); if(row?.owner===user) row.expires=now},'Post cancelled.')}>Cancel post</button></>}
      <button onClick={async () => { try { await navigator.clipboard.writeText(`${activity.title} at ${places[activity.place]} (BETWEEN demo)`);setStatus('Meeting details copied.') } catch {setStatus('Clipboard unavailable.')} }}>Share</button>
      <button onClick={() => void update(draft => { const flag=`Post: ${activity.id} reported by ${user}`;if(!draft.flags.includes(flag))draft.flags.push(flag) },'Report recorded in demo moderation.')}>Report</button>
      </div>
      {visible && joined && confirmed && detail===activity.id && <section className="chat">
        <h4>Group chat</h4>
        {data?.messages.filter(message => message.group===activity.id&&!profile?.blocked.includes(message.user)&&!data.profiles[message.user]?.blocked.includes(user)).map((message,index) => <p key={index}><strong>{message.user}:</strong> {message.text}</p>)}
        <form className="actions" onSubmit={async event => {
          event.preventDefault(); const form=event.currentTarget; const text=String(new FormData(form).get('message')).trim()
          if (!text) return
          if (await update(draft => {
            const group=draft.activities.find(row=>row.id===activity.id)
            if (!group?.members.includes(user)||group.members.length<group.min||group.expires<=now) throw Error('Group chat is closed.')
            draft.messages.push({group:activity.id,user,text})
          },'Message sent.')) form.reset()
        }}><input name="message" aria-label="Message" maxLength={500} required/><button>Send</button></form>
      </section>}
    </article>
  }

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const fields = new FormData(form)
    const title = String(fields.get('title')).trim()
    const description = String(fields.get('detail')).trim()
    const kind = String(fields.get('kind'))
    const capacity = Number(fields.get('capacity'))
    const min = Number(fields.get('minimum'))
    if (!title || !description || min>capacity) {setStatus('Enter a title, details and a minimum within capacity.');return}
    if (await update(draft => {
      const prior = editing ? draft.activities.find(item => item.id===editing.id && item.owner===user && item.expires>now) : undefined
      if (editing && !prior) throw Error('Post no longer available.')
      if (prior && prior.members.length>capacity) throw Error('Capacity is below the current membership.')
      const values = { title, detail:description, kind, place:fields.get('place') as Place, duration:Number(fields.get('duration')),capacity,min,expires:now+Number(fields.get('expiry'))*minute,tags:fields.getAll('tags').map(String) }
      if (prior) Object.assign(prior,values)
      else draft.activities.push({...values,id:crypto.randomUUID(),owner:user,members:[],stock:kind==='Giveaway'?capacity:undefined})
    },'Post saved.')) {form.reset();setEditing(undefined)}
  }

  if (tab==='Landing') return <div className="landing">
    <header className="landing-head"><Logo/><span>Greenwich Campus</span></header>
    <main className="landing-grid">
      <div><p className="campus"><MapPin size={16}/> Greenwich, London</p><h1>Make the most of the time between lectures.</h1>
      <p className="intro">Find something worth doing in your next gap, with enough time to get back to class.</p>
      <div className="actions"><button className="primary" onClick={() => go('Now')}>Explore Demo <ArrowRight size={18}/></button><button onClick={() => go('Me')}>Get Started</button></div></div>
      <section className="preview"><div className="row"><strong>Try a break</strong><ArrowDownRight aria-hidden size={36}/></div>
        <div className="big mono">{duration(preview)}</div>
        <label className="stack">Break length <input type="range" min={15} max={120} step={5} value={preview} onChange={event => setPreview(Number(event.target.value))}/></label>
        <p>{previewSuggestions.length} things fit this gap</p>
        {previewSuggestions.slice(0,3).map(row => <div className="preview-line row" key={row.activity.id}><strong>{row.activity.title}</strong><span className="mono">{row.activity.duration} min</span></div>)}
      </section>
    </main>
    <footer>Independent student project · Campus reference and fictional demo</footer>
  </div>

  return <div className="shell">
    <aside className="rail"><button className="brand" aria-label="BETWEEN home" onClick={() => go('Landing')}><Logo/></button>
      <nav aria-label="Main">{tabs.map(({name,icon:Icon}) => <button key={name} aria-current={tab===name?'page':undefined} onClick={() => {setEditing(undefined);go(name)}}><Icon size={20}/>{name}</button>)}</nav>
      <div className="rail-end"><span className="sub">Next commitment</span><strong>{next?.title ?? 'Nothing scheduled'}</strong>{next&&<span>{clock(next.start)} · {places[next.place]}</span>}</div>
    </aside>
    <main className="content">
      <header className="top"><span className="campus"><MapPin size={16}/> Greenwich Campus</span><span className="pill demo">Demo simulation</span><button className="user" onClick={() => go('Me')} aria-label="Open profile">{profile?.name?.[0] ?? 'R'}</button></header>
      {!online&&<p className="notice">Offline · Local demo and saved campus reference</p>}
      <div className="status" role="status">{status}</div>
      {!data || !profile ? <p>Opening demo storage…</p> : <>
      {tab==='Now' && <>
        <h1>Now<span>.</span></h1>
        <section className="gap-panel">
          <div><p>{current?'In a commitment':minutes?'Free until '+clock(windowInfo.end):schedule.length?'End of day':'No timetable yet'}</p>
            <div className="big mono">{current?clock(current.end):duration(minutes)}</div><span className="mono">Demo clock {clock(now)}</span></div>
          <div className="next"><span>{current?'Until':next?'Up next':'Your time'}</span><h2>{current?.title ?? next?.title ?? 'Set a break length'}</h2>
            {(current||next)&&<p>{places[(current??next)!.place]}</p>}
            {directDeparture!==undefined&&!current&&<><p className="mono">Leave by {clock(directDeparture)}</p><button onClick={() => {setReminder(directDeparture);setStatus(`Departure reminder set for ${clock(directDeparture)}. Keep this tab open.`)}}><Bell size={16}/> Set departure reminder</button></>}</div>
        </section>
        <div className="controls"><div className="actions"><span>Break length</span>{lengths.map(length => <button key={length} aria-pressed={available===length} onClick={() => setAvailable(length)}>{length} min</button>)}<button aria-pressed={available===undefined} onClick={() => setAvailable(undefined)}>Timetable</button>
          <label className="inline">Custom <input aria-label="Custom minutes" type="number" min="1" max="720" value={available??''} onChange={event=>setAvailable(event.target.value?Math.max(1,Math.min(720,Number(event.target.value))):undefined)}/></label></div>
          <div className="actions"><label className="inline">Starting at <select value={origin} onChange={event=>setOrigin(event.target.value as Place)}>{meetingSelect}</select></label><label className="inline">Max walk <select value={maxWalk} onChange={event=>setMaxWalk(Number(event.target.value))}>{[0,3,5,10,15].map(value=><option key={value} value={value}>{value} min</option>)}</select></label></div>
          <div className="actions">{filters.map(filter=><button key={filter} aria-pressed={selected.includes(filter)} onClick={()=>setSelected(selected.includes(filter)?selected.filter(item=>item!==filter):[...selected,filter])}>{filter}</button>)}</div>
        </div>
        <div className="row section-head"><h2>Fits your gap</h2><span>{recommendations.length} options</span></div>
        {!recommendations.length&&<p className="empty">{current?'Check again after this commitment.':'No matches. Adjust your filters, starting point or break length.'}</p>}
        <div className="grid">{recommendations.map(fit=>activityCard(fit.activity,fit))}</div>
        <details className="section-head"><summary>All campus posts</summary><div className="grid">{data.activities.filter(row=>row.expires>now).map(row=>activityCard(row))}</div></details>
      </>}
      {tab==='Map'&&<>
        <h1>Campus map<span>.</span></h1>
        <label className="stack">Search facilities <input value={query} onChange={event=>setQuery(event.target.value)} placeholder="Buildings, printers, study space"/></label>
        <div className="map" aria-label="Approximate campus schematic">
          <span className="river">River Thames</span>
          {Object.entries(places).map(([id,name])=><button key={id} className={`pin pin-${id}`} aria-pressed={mapPlace===id} onClick={()=>setMapPlace(id as Place)}><MapPin size={16}/>{name}</button>)}
          <span className="map-caption">Campus schematic · approximate positions</span>
        </div>
        <div className="grid">{Object.entries(places).filter(([id,name])=>search(name+' '+facilityDetails[id as Place])&&(query||id===mapPlace)).map(([id,name])=>
          <article className="activity" key={id}><h3>{name}</h3><p>{facilityDetails[id as Place]}</p>
            <div className="actions"><a href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(name+', Greenwich, London')}`} target="_blank" rel="noreferrer">Walking directions</a>
              {id==='library'&&<a href={hours} target="_blank" rel="noreferrer">Official opening hours</a>}<button onClick={()=>{setOrigin(id as Place);go('Now')}}>Start my gap here</button></div></article>)}</div>
        <h2 className="section-head">Campus Radar</h2><p>Fictional community reports expire after 60 minutes.</p>
        <form className="actions" onSubmit={async event=>{
          event.preventDefault();const form=event.currentTarget;const title=String(new FormData(form).get('report')).trim()
          if(title&&await update(draft=>draft.reports.unshift({id:crypto.randomUUID(),title,place:mapPlace,at:now,votes:{}}),'Report added.'))form.reset()
        }}><input name="report" aria-label="Campus report" maxLength={100} required placeholder={`Report at ${places[mapPlace]}`}/><button>Add report</button></form>
        <div className="grid">{data.reports.filter(report=>report.at<=now&&report.at+60*minute>now&&search(report.title+' '+places[report.place])).map(report=>
          <article className="activity" key={report.id}><span className="mono">{clock(report.at)} · Community</span><h3>{report.title}</h3><p>{places[report.place]}</p>
            <p>{Object.values(report.votes).filter(Boolean).length} confirmations · {Object.values(report.votes).filter(vote=>!vote).length} disputes</p>
            <div className="actions">{[true,false].map(vote=><button key={String(vote)} aria-pressed={report.votes[user]===vote} onClick={()=>void update(draft=>{const row=draft.reports.find(item=>item.id===report.id);if(!row||row.at+60*minute<=now)throw Error('Report expired.'); row.votes[user]=vote},vote?'Report confirmed.':'Report disputed.')}>{vote?'Confirm':'Dispute'}</button>)}</div>
          </article>)}</div>
      </>}
      {tab==='Create'&&<>
        <h1>{editing?'Edit post':'Create a post'}<span>.</span></h1>
        <form key={editing?.id??'new'} className="form" onSubmit={create}>
          <label>Title<input name="title" required maxLength={90} defaultValue={editing?.title}/></label>
          <label>Details<textarea name="detail" required maxLength={500} defaultValue={editing?.detail} placeholder="Describe the activity and where to meet in public."/></label>
          <label>Type<select name="kind" defaultValue={editing?.kind}>{(editing?[editing.kind]:kinds).map(kind=><option key={kind}>{kind}</option>)}</select></label>
          <label>Public meeting building<select name="place" defaultValue={editing?.place}>{meetingSelect}</select></label>
          <div className="grid"><label>Duration (min)<input name="duration" type="number" min="1" max="240" defaultValue={editing?.duration??30} required/></label>
          <label>Capacity or initial stock<input name="capacity" type="number" min="1" max="100" defaultValue={editing?.capacity??5} required/></label>
          <label>Unlock minimum<input name="minimum" type="number" min="1" max="100" defaultValue={editing?.min??1} required/></label>
          <label>Expires in (min)<input name="expiry" type="number" min="5" max="720" defaultValue="120" required/></label></div>
          <fieldset><legend>Tags</legend><div className="actions">{filters.map(filter=><label className="inline" key={filter}><input type="checkbox" name="tags" value={filter} defaultChecked={editing?.tags.includes(filter)}/>{filter}</label>)}</div></fieldset>
          <button className="primary">{editing?'Save changes':'Publish demo post'}</button>
        </form>
      </>}
      {tab==='Connect'&&<>
        <h1>Connect<span>.</span></h1>
        <h2>Unlock together</h2><div className="grid">{data.activities.filter(row=>row.min>1&&row.expires>now).map(row=>activityCard(row))}</div>
        <h2 className="section-head">Borrow on campus</h2><p>Meet in a public campus building. Keep loans free and agree a return time together.</p>
        <div className="grid">{data.loans.filter(loan=>!profile.blocked.includes(loan.requester)&&!data.profiles[loan.requester]?.blocked.includes(user)).map(loan=>{
          const steps=['Requested','Offered','Accepted','Collected','Returned','Completed']
          const index=steps.indexOf(loan.state)
          const allowed=[loan.requester!==user,loan.requester===user,loan.helper===user,loan.requester===user,loan.helper===user][index]
          return <article className="activity" key={loan.id}><span className="pill">{loan.state}</span><h3>{loan.item}</h3><p>{loan.requester} · Stockwell Street Library</p>
            {loan.code&&loan.requester===user&&index===2&&<p>Handover code <strong>{loan.code}</strong></p>}
            {allowed&&<form className="actions" onSubmit={event=>{
              event.preventDefault();const code=new FormData(event.currentTarget).get('code')
              void update(draft=>{
                const row=draft.loans.find(item=>item.id===loan.id)
                if(!row||row.state!==loan.state)throw Error('Request changed. Review its current status.')
                if(index===2&&code!==row.code)throw Error('Handover code did not match.')
                row.state=steps[index+1]
                if(index===0)row.helper=user
                if(index===1)row.code=String(1000+crypto.getRandomValues(new Uint32Array(1))[0]%9000)
                draft.notices.push({user:index%2===0?row.requester:row.helper!,text:`${row.item}: ${row.state}`})
              },`Loan ${steps[index+1].toLowerCase()}.`)
            }}>{index===2&&<input name="code" aria-label="Handover code" required inputMode="numeric" maxLength={4}/>}<button className="primary">{['Offer to lend','Accept offer','Confirm collection','Mark returned','Complete loan'][index]}</button></form>}
            {(loan.requester===user||loan.helper===user)&&<button onClick={()=>void update(draft=>draft.flags.push(`Loan dispute ${loan.id} from ${user}`),'Dispute recorded.')}>Report dispute</button>}
          </article>
        })}</div>
        <h2 className="section-head">Free offers</h2><div className="grid">{data.activities.filter(row=>row.stock!==undefined&&row.expires>now).map(row=>activityCard(row))}</div>
        <h2 className="section-head">Available students</h2>
        {!profile.available?<p>Opt in under Me to see fictional students with shared interests.</p>:<div className="grid">{Object.entries(data.profiles).filter(([id,person])=>id!==user&&person.available&&!profile.blocked.includes(id)&&!person.blocked.includes(user)&&person.interests.split(',').some(value=>interests.includes(value.trim()))).map(([id,person])=><article className="activity" key={id}><h3>{person.name}</h3><p>{person.interests}</p><button onClick={()=>void update(draft=>draft.profiles[user].blocked.push(id),'Student blocked.')}>Block</button></article>)}</div>}
      </>}
      {tab==='Me'&&<>
        <h1>Me<span>.</span></h1>
        <div className="grid">
        <form className="form" key={user} onSubmit={event=>{
          event.preventDefault();const fields=new FormData(event.currentTarget)
          void update(draft=>{Object.assign(draft.profiles[user],{name:String(fields.get('name')).trim()||user,course:String(fields.get('course')).trim(),interests:String(fields.get('interests')).trim(),available:fields.has('available')})},'Profile saved.')
        }}><h2>Profile and privacy</h2><label>Campus<select><option>Greenwich Campus</option></select></label>
          <label>Display name<input name="name" defaultValue={profile.name} maxLength={50} required/></label><label>Course (optional)<input name="course" defaultValue={profile.course} maxLength={90}/></label>
          <label>Interests<input name="interests" defaultValue={profile.interests} maxLength={150}/></label><label className="inline"><input type="checkbox" name="available" defaultChecked={profile.available}/> Share availability for matching</label>
          <button className="primary">Save profile</button></form>
        <section className="form"><h2>Demo controls</h2><label>Fictional user<select value={user} onChange={event=>{setUser(event.target.value);setAvailable(undefined);setDetail('');setReminder(undefined);setStatus('Demo user changed.')}}>{profiles.map(name=><option key={name}>{name}</option>)}</select></label>
          <div className="actions"><button onClick={()=>setNow(value=>value+15*minute)}>Advance 15 min</button><button aria-pressed={live} onClick={()=>setLive(!live)}>{live?'Pause clock':'Run clock'}</button></div>
          <label>Departure buffer (min)<input type="number" min="0" max="30" value={buffer} onChange={event=>setBuffer(Math.min(30,Math.max(0,Number(event.target.value))))}/></label>
          <button onClick={()=>{document.documentElement.classList.toggle('dark');localStorage.setItem('between-theme',document.documentElement.classList.contains('dark')?'dark':'light')}}>Toggle dark mode</button>
          <button onClick={async()=>setStatus('Notification' in window?`Browser reminders: ${await Notification.requestPermission()}. Keep this tab open.`:'Browser notifications unavailable.')}>Enable browser reminders</button>
          <button onClick={reset}>Reset all fictional data</button></section>
        </div>
        <h2 className="section-head">Timetable</h2><p>Times shown for London. Imported timestamps are saved as UTC instants.</p>
        <div className="schedule">{[...schedule].sort((a,b)=>a.start-b.start).map(entry=><article key={entry.id} className="row"><div><strong>{entry.title}</strong><p className="mono">{new Intl.DateTimeFormat('en-GB',{dateStyle:'medium',timeZone:'Europe/London'}).format(entry.start)} · {clock(entry.start)}–{clock(entry.end)} · {places[entry.place]}</p>{schedule.some(other=>other.id!==entry.id&&other.start<entry.end&&entry.start<other.end)&&<p>Overlapping commitment</p>}</div>
          <button onClick={()=>void update(draft=>{draft.schedules[user]=draft.schedules[user].filter(item=>item.id!==entry.id)},'Commitment removed.')}>Remove</button></article>)}</div>
        <form className="form" onSubmit={event=>{
          event.preventDefault(); const form=event.currentTarget;const fields=new FormData(form)
          const start=londonDate(String(fields.get('start')));const end=londonDate(String(fields.get('end')))
          if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start){setStatus('Enter valid London times with an end after the start.');return}
          void update(draft=>{(draft.schedules[user]??=[]).push({id:crypto.randomUUID(),title:String(fields.get('title')).trim(),start,end,place:fields.get('place') as Place})},'Commitment saved.')
        }}><h3>Add commitment</h3><label>Title<input name="title" maxLength={90} required/></label>
          <div className="grid"><label>London start<input name="start" type="datetime-local" required/></label><label>London end<input name="end" type="datetime-local" required/></label></div>
          <label>Building<select name="place">{meetingSelect}</select></label><button>Add to timetable</button></form>
        <label className="form">Import .ics file <input type="file" accept=".ics,text/calendar" onChange={async event=>{
          const input=event.currentTarget;const file=input.files?.[0];if(!file)return
          try{
            if(file.size>2_000_000)throw Error('Calendar exceeds 2 MB.')
            const root=new ICAL.Component(ICAL.parse(await file.text()))
            root.getAllSubcomponents('vtimezone').forEach(component=>ICAL.TimezoneService.register(component))
            const entries=root.getAllSubcomponents('vevent')
            const cancelled=new Set(entries.filter(component=>component.getFirstPropertyValue('status')==='CANCELLED').map(component=>String(component.getFirstPropertyValue('uid'))))
            function timestamp(time: ICAL.Time) {
              if(time.zone===ICAL.Timezone.localTimezone)return londonDate(time.toString().slice(0,16))
              return time.toJSDate().getTime()
            }
            const imported=entries.filter(component=>!cancelled.has(String(component.getFirstPropertyValue('uid')))).flatMap(component=>{
              const item=new ICAL.Event(component)
              if(!item.startDate||!item.endDate)return []
              const iterator=item.isRecurring()?item.iterator():undefined
              const rows=[]
              let occurrence=iterator?iterator.next():item.startDate
              for(let count=0;occurrence&&count<100;count++){
                const entry=iterator?item.getOccurrenceDetails(occurrence):{startDate:item.startDate,endDate:item.endDate,item}
                const start=timestamp(entry.startDate),end=timestamp(entry.endDate)
                if(Number.isFinite(start)&&end>start)rows.push({id:`ics-${item.uid}-${start}`,title:entry.item.summary||'Imported commitment',start,end,place:'king' as const})
                occurrence=iterator?iterator.next():null
              }
              return rows
            })
            await update(draft=>{
              const existing=new Map((draft.schedules[user]??[]).filter(row=>![...cancelled].some(uid=>row.id.startsWith(`ics-${uid}-`))).map(row=>[row.id,row]))
              imported.forEach(row=>existing.set(row.id,row));draft.schedules[user]=[...existing.values()]
            },'Calendar imported. Check building assignments and overlapping commitments.')
          }catch(error){setStatus(error instanceof Error?error.message:'Calendar could not be read.')}
          input.value=''
        }}/></label>
        <h2 className="section-head">Notifications</h2>
        {data.notices.filter(notice=>notice.user===user).length?data.notices.filter(notice=>notice.user===user).map((notice,index)=><p key={index}>{notice.text}</p>):<p>No notifications yet.</p>}
        <h2 className="section-head">Safety and data</h2>
        <p>Use public meeting points. Respect other students’ privacy. Report harassment, unsafe items or suspicious requests through the relevant post.</p>
        {profile.blocked.map(id=><button key={id} onClick={()=>void update(draft=>{draft.profiles[user].blocked=draft.profiles[user].blocked.filter(value=>value!==id)},'Student unblocked.')}>Unblock {id}</button>)}
        <div className="actions"><button onClick={()=>{
          const url=URL.createObjectURL(new Blob([JSON.stringify({profile,schedule,reservations:data.reservations.filter(row=>row.user===user),messages:data.messages.filter(message=>message.user===user)},null,2)],{type:'application/json'}))
          const link=document.createElement('a');link.href=url;link.download='between-demo-export.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
        }}>Export my demo data</button><button onClick={()=>{setDetail(detail==='delete'?'':'delete')}}>Delete my demo data</button></div>
        {detail==='delete'&&<button onClick={()=>void update(draft=>{
          const fresh=seed();draft.profiles[user]={...fresh.profiles[user],available:false};draft.schedules[user]=[]
          draft.activities=draft.activities.filter(row=>row.owner!==user)
          draft.activities.forEach(row=>{row.members=row.members.filter(member=>member!==user);row.waitlist=row.waitlist?.filter(member=>member!==user)})
          draft.messages=draft.messages.filter(message=>message.user!==user)
          draft.notices=draft.notices.filter(notice=>notice.user!==user)
          draft.reports.forEach(report=>delete report.votes[user])
          draft.reservations.forEach(row=>{if(row.user===user&&!row.collected)row.until=now});sweep(draft,now)
          draft.reservations=draft.reservations.filter(row=>row.user!==user)
        },'Personal demo entries cleared.')}>Confirm deletion</button>}
        {user==='Rafi'&&<details className="section-head"><summary>Fictional moderation queue</summary>{data.flags.length?data.flags.map(flag=><p key={flag}>{flag} <button onClick={()=>void update(draft=>{draft.flags=draft.flags.filter(row=>row!==flag)},'Report resolved.')}>Resolve</button></p>):<p>Nothing awaiting review.</p>}</details>}
      </>}
      </>}
      <footer>Independent student project · Walking times are estimates</footer>
    </main>
  </div>
}

function Logo() {
  return <span className="logo">BET<span>W</span>EEN</span>
}

function londonDate(value: string) {
  const naive = Date.parse(value+'Z')
  if(!Number.isFinite(naive))return NaN
  const formatter=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/London',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'})
  return [naive-minute*60,naive].find(candidate=>formatter.format(candidate).replace(' ','T')===value)??NaN
}
