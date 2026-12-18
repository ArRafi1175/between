import { type Activity, type Commitment, type Place, minute } from './gap'

export const initialClock = Date.parse('2026-12-16T12:18:00Z')
export const profiles = ['Rafi','Amira','Maya','Theo','Freya','Omar','Aisha','Ben','Sam','Leila','Priya','Jude','Ella','Noah','Tom','Jas','Iman','Ari','Ali','Zoe','Dani','Ivy','Ana','Kai','Evie']
export const kinds = ['Activity','Study','Teammate','Help','Lending','Giveaway','Campus']
export type Profile = { name: string; course: string; interests: string; available: boolean; blocked: string[] }
export type Report = { id: string; title: string; place: Place; at: number; votes: Record<string, boolean> }
export type Loan = { id: string; item: string; requester: string; state: string; helper?: string; code?: string }
export type Data = {
  activities: Activity[]; schedules: Record<string, Commitment[]>; reports: Report[];
  loans: Loan[]; reservations: { activity: string; user: string; until: number; collected: boolean }[];
  messages: { group: string; user: string; text: string }[]; flags: string[];
  profiles: Record<string, Profile>; notices: { user: string; text: string }[];
}
export function seed(): Data {
  const row = (id: string,title: string,place: Place,duration: number,kind: string,tags: string[],detail: string,extra: Partial<Activity> = {}): Activity =>
    ({id,title,place,duration,kind,tags,detail,capacity: 12,min: 1,members: [],expires: initialClock+180*minute,...extra})
  return {
    activities: [
      row('photo','Riverside photography walk','dreadnought',55,'Activity',['photography','Free','Social'],'Meet outside Dreadnought for a short loop along the Thames.'),
      row('football','Five-a-side football','park',75,'Activity',['Free','Social'],'A friendly kickabout by Greenwich Park.',{start:initialClock+42*minute}),
      row('study','Cyber security study group','library',35,'Study',['coding','Free','Quiet','Accessible'],'Work through this week’s networking exercises at the library entrance.',{min:3,capacity:5,members:['Amira','Theo']}),
      row('fruit','Free fruit at Dreadnought','dreadnought',5,'Giveaway',['Free','Accessible'],'Organiser says whole fruit. Ingredients and handling are unverified.',{stock:6}),
      row('read','Quiet reading break','library',15,'Study',['Free','Quiet','Accessible'],'Find a seat in the library and get through a few pages.'),
      row('code','Hackathon idea swap','king',25,'Teammate',['hackathons','Social','Free'],'Bring one idea to discuss by the main entrance.'),
      row('debug','Debugging drop-in','dreadnought',20,'Help',['coding','Free'],'Bring a small reproducible example to the entrance.'),
      row('sketch','Sketch at Queen Anne','anne',30,'Activity',['Free','Quiet'],'Take a sketchbook to Queen Anne Court.'),
      row('print','Print your lecture notes','library',10,'Campus',['Accessible'],'Check printer access and charges with the library.'),
      row('fresh','Fresh air in Greenwich Park','park',20,'Activity',['Free'],'Take a short walk along the public paths.'),
      row('crit','Portfolio feedback','library',25,'Help',['photography','Free'],'Swap feedback on two images at the entrance.'),
      ...['Notebooks','Pencils','Folders','Postcards'].map((item,i) =>
        row('offer'+i,'Spare '+item.toLowerCase(),'library',5,'Giveaway',['Free'],'Collect at the building entrance.',{stock:i+2})),
    ],
    schedules: { Rafi: [
      {id:'morning',title:'Web development lab',start:initialClock-108*minute,end:initialClock-3*minute,place:'dreadnought'},
      {id:'lecture',title:'Network Security',start:initialClock+102*minute,end:initialClock+162*minute,place:'king'},
      ...['Software engineering','Systems workshop','Programming lab','Project seminar'].map((title,i) =>
        ({id:'week'+i,title,start:initialClock+(i<2?i-2:i-1)*1440*minute,end:initialClock+((i<2?i-2:i-1)*1440+60)*minute,place:'king' as const})),
    ] },
    profiles: Object.fromEntries(profiles.map(name => [name,{name,course:name==='Rafi'?'Computer Science (Cyber Security)':'',interests:name==='Rafi'?'coding, photography, hackathons':'coding, photography',available:['Amira','Maya','Theo'].includes(name),blocked:[]} ])),
    reports: ['Quiet seats available','Printer queue moving','Entrance route clear','Study tables occupied','Café busy','Water refill available','Fewer seats upstairs','Power sockets in use','Short queue at reception','Entrance busy'].map((title,i): Report => {
      const votes: Record<string, boolean> = {}
      if (i===0) Object.assign(votes, {Amira:true,Theo:true})
      return {id:'r'+i,title,place:i<2?'library':'dreadnought',at:initialClock-(i*4+2)*minute,votes}
    }),
    loans:['USB-C laptop charger','Scientific calculator','HDMI adapter','Ruler','Umbrella'].map((item,i) => ({id:'loan'+i,item,requester:profiles[i+1],state:'Requested'})),
    reservations:[],messages:[{group:'study',user:'Amira',text:'Let’s meet by the Stockwell Street entrance.'}],flags:[],notices:[],
  }
}

export interface Repository {
  read(): Promise<Data>
  update(change: (data: Data) => void): Promise<Data>
  watch(change: () => void): () => void
}

export function localRepository(): Repository {
  const channel = new BroadcastChannel('between-demo-v1')
  const connection = new Promise<IDBDatabase>((resolve,reject) => {
    const request = indexedDB.open('between-demo-v1',1)
    request.onupgradeneeded = () => request.result.createObjectStore('demo')
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
  async function transact(change?: (data: Data) => void): Promise<Data> {
    const db = await connection
    return new Promise((resolve,reject) => {
      const transaction = db.transaction('demo',change?'readwrite':'readonly')
      const store = transaction.objectStore('demo')
      const request = store.get('state')
      let data: Data
      request.onsuccess = () => {
        data = request.result ?? seed()
        if (change) {
          try { change(data); store.put(data,'state') }
          catch (error) { transaction.abort(); reject(error) }
        }
      }
      transaction.oncomplete = () => { if(change) channel.postMessage('update'); resolve(data) }
      transaction.onerror = () => reject(transaction.error)
      transaction.onabort = () => reject(transaction.error)
    })
  }
  return {
    read: () => transact(), update: change => transact(change),
    watch(change) { channel.addEventListener('message',change); return () => channel.removeEventListener('message',change) },
  }
}
export function sweep(data: Data, now: number) {
  data.reservations = data.reservations.filter(reservation => {
    if (reservation.collected || reservation.until > now) return true
    const offer = data.activities.find(activity => activity.id === reservation.activity)
    if (offer?.stock !== undefined) offer.stock += 1
    return false
  })
}
export function toggleJoin(data: Data, id: string, user: string, now: number) {
  const activity = data.activities.find(row => row.id === id)
  if (!activity || activity.expires <= now) throw Error('This activity has expired.')
  const qualified = activity.members.length >= activity.min
  activity.waitlist ??= []
  if (activity.members.includes(user)) {
    activity.members = activity.members.filter(member => member !== user)
    if (activity.waitlist.length) activity.members.push(activity.waitlist.shift()!)
  } else if (activity.waitlist.includes(user)) {
    activity.waitlist = activity.waitlist.filter(member => member !== user)
  } else if (activity.members.length < activity.capacity) activity.members.push(user)
  else activity.waitlist.push(user)
  if (qualified !== (activity.members.length >= activity.min)) {
    activity.members.forEach(member => data.notices.push({user:member,text:activity.title+(qualified?' needs another member.':' is confirmed.')}))
  }
}
export function reserve(data: Data, id: string, user: string, now: number) {
  sweep(data,now)
  const offer = data.activities.find(activity => activity.id === id)
  if (!offer?.stock || offer.expires <= now) throw Error('This offer is unavailable.')
  if (data.reservations.some(row => row.user===user && row.activity===id)) throw Error('You already reserved this offer.')
  offer.stock -= 1
  data.reservations.push({activity:id,user,until:Math.min(offer.expires,now+15*minute),collected:false})
}
