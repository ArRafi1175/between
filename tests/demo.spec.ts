import { test, expect } from '@playwright/test'

test('demo walkthrough and reservation expiry',async ({page})=>{
  await page.goto('/')
  await page.getByRole('button',{name:'Explore Demo'}).click()
  await expect(page.locator('.gap-panel')).toContainText('1h 42m')
  const photo=page.getByRole('heading',{name:'Riverside photography walk'})
  await expect(photo.first()).toBeVisible()
  await page.getByRole('button',{name:'30 min',exact:true}).click()
  await expect(photo.first()).toBeHidden()
  await page.getByRole('button',{name:'Timetable',exact:true}).click()
  await expect(photo.first()).toBeVisible()
  await page.getByRole('button',{name:'Map',exact:true}).click()
  const report=page.locator('article').filter({hasText:'Quiet seats available'})
  await report.getByRole('button',{name:'Confirm',exact:true}).click()
  await expect(report).toContainText('3 confirmations')
  await page.getByRole('button',{name:'Connect',exact:true}).click()
  const group=page.locator('article').filter({hasText:'Cyber security study group'})
  await group.getByRole('button',{name:'Join',exact:true}).click()
  await expect(group).toContainText('Confirmed')
  await group.getByRole('button',{name:'Group chat'}).click()
  await group.getByRole('textbox',{name:'Message'}).fill('I can bring my notes.')
  await group.getByRole('button',{name:'Send'}).click()
  await expect(group).toContainText('I can bring my notes.')
  const fruit=page.locator('article').filter({hasText:'Free fruit at Dreadnought'})
  await fruit.getByRole('button',{name:'Reserve',exact:true}).click()
  await expect(fruit).toContainText('5 remaining')
  const charger=page.locator('article').filter({hasText:'USB-C laptop charger'})
  await charger.getByRole('button',{name:'Offer to lend'}).click()
  await expect(charger).toContainText('Offered')
  await page.getByRole('button',{name:'Me',exact:true}).click()
  await page.getByRole('button',{name:'Advance 15 min'}).click()
  await page.getByRole('button',{name:'Connect',exact:true}).click()
  await expect(fruit).toContainText('6 remaining')
})

test('layouts fit six target widths',async ({page})=>{
  const errors: string[]=[]
  page.on('pageerror',error=>errors.push(error.message))
  for (const width of [360,390,430,768,1024,1440]) {
    await page.setViewportSize({width,height:900})
    await page.goto('/')
    await expect(page.getByRole('heading',{level:1})).toBeVisible()
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    await page.getByRole('button',{name:'Explore Demo'}).click()
    for(const view of ['Now','Map','Create','Connect','Me']) {
      await page.getByRole('button',{name:view,exact:true}).click()
      await expect(page.getByRole('heading',{level:1})).toBeVisible()
      expect(await page.evaluate(()=>document.documentElement.scrollWidth),view+' at '+width).toBeLessThanOrEqual(width)
    }
  }
  expect(errors).toEqual([])
})

test('concurrent joins share capacity and waitlist across tabs',async ({context})=>{
  const names=['Rafi','Maya','Freya','Omar']
  const pages=await Promise.all(names.map(async name=>{
    const page=await context.newPage()
    await page.goto('/')
    await page.getByRole('button',{name:'Get Started'}).click()
    await page.getByLabel('Fictional user').selectOption(name)
    await page.getByRole('button',{name:'Connect',exact:true}).click()
    return page
  }))
  const groups=pages.map(page=>page.locator('article').filter({hasText:'Cyber security study group'}))
  await Promise.all(groups.map(group=>group.getByRole('button',{name:/^Join( waitlist)?$/}).click()))
  for(const group of groups) await expect(group).toContainText('5/5 joined')
  const queued=await Promise.all(groups.map(group=>group.getByRole('button',{name:'Leave waitlist'}).count()))
  expect(queued.reduce((sum,count)=>sum+count,0)).toBe(1)
  await groups[queued.indexOf(0)].getByRole('button',{name:'Leave',exact:true}).click()
  await expect(groups[queued.indexOf(1)].getByRole('button',{name:'Leave',exact:true})).toBeVisible()
})

test('duplicate ICS import is idempotent and stays in the selected schedule view',async ({page})=>{
  const calendar=Buffer.from([
    'BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//BETWEEN//Test//EN','BEGIN:VEVENT','UID:import-test',
    'DTSTART:20261216T140000Z','DTEND:20261216T150000Z','SUMMARY:Imported test lecture',
    'END:VEVENT','END:VCALENDAR','',
  ].join('\r\n'))
  await page.goto('/')
  await page.getByRole('button',{name:'Get Started'}).click()
  for(let count=0;count<2;count++){
    await page.getByLabel('Import .ics file').setInputFiles({name:'fixture.ics',mimeType:'text/calendar',buffer:calendar})
    await expect(page.getByRole('status')).toContainText('Calendar imported')
    await expect(page.getByText('Imported test lecture',{exact:true})).toHaveCount(1)
  }
  await expect(page.getByText('Overlapping commitment',{exact:true})).toHaveCount(2)
  await page.getByLabel('Fictional user').selectOption('Amira')
  await expect(page.getByText('Imported test lecture',{exact:true})).toHaveCount(0)
})

test('ICS applies moved and cancelled weekly instances',async ({page})=>{
  const calendar=Buffer.from([
    'BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//BETWEEN//Test//EN',
    'BEGIN:VEVENT','UID:weekly-test','DTSTART:20261202T100000Z','DTEND:20261202T110000Z',
    'RRULE:FREQ=WEEKLY;COUNT=3','SUMMARY:Weekly fixture','END:VEVENT',
    'BEGIN:VEVENT','UID:weekly-test','RECURRENCE-ID:20261209T100000Z','DTSTART:20261209T120000Z',
    'DTEND:20261209T130000Z','SUMMARY:Moved fixture','END:VEVENT',
    'BEGIN:VEVENT','UID:weekly-test','RECURRENCE-ID:20261216T100000Z','STATUS:CANCELLED','END:VEVENT',
    'END:VCALENDAR','',
  ].join('\r\n'))
  await page.goto('/')
  await page.getByRole('button',{name:'Get Started'}).click()
  await page.getByLabel('Import .ics file').setInputFiles({name:'weekly.ics',mimeType:'text/calendar',buffer:calendar})
  await expect(page.getByRole('status')).toContainText('Calendar imported')
  await expect(page.getByText('Weekly fixture',{exact:true})).toHaveCount(1)
  await expect(page.locator('article').filter({hasText:'Moved fixture'})).toContainText('12:00–13:00')
})

test('first visit prepares an offline campus reference',async ({page,context})=>{
  await page.goto('/')
  await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller))
  await context.setOffline(true)
  await page.reload()
  await page.getByRole('button',{name:'Explore Demo'}).click()
  await page.getByRole('button',{name:'Map',exact:true}).click()
  await expect(page.getByText('Offline · Local demo and saved campus reference')).toBeVisible()
  await expect(page.getByRole('heading',{name:'Stockwell Street Library'})).toBeVisible()
})
