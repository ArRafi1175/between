import { chromium, expect } from '@playwright/test'
import { mkdir } from 'node:fs/promises'
import { spawn } from 'node:child_process'
import { performance } from 'node:perf_hooks'
import { render } from './render.mjs'

const dir = 'deliverables'
await mkdir(dir,{recursive:true})
const server = spawn(process.execPath,['scripts/serve.mjs'],{stdio:'inherit',env:{...process.env,PORT:'3011'}})
let browser
try {
  for (let retries=0; retries<30; retries++) {
    try { if ((await fetch('http://127.0.0.1:3011')).ok) break } catch {}
    await new Promise(resolve=>setTimeout(resolve,250))
  }
  browser = await chromium.launch({channel:process.env.BETWEEN_BROWSER||undefined})
  const viewport={width:1920,height:1080}
  const context=await browser.newContext({viewport,recordVideo:{dir,size:viewport},reducedMotion:'reduce'})
  const page=await context.newPage()
  await page.goto('http://127.0.0.1:3011',{waitUntil:'networkidle'})
  await expect(page.getByRole('heading',{name:'Make the most of the time between lectures.'})).toBeVisible()
  // Video starts before navigation. Keep the first scene on the loaded landing page.
  const loadedAt = performance.now()
  const video = page.video()
  async function at(seconds) { const wait=loadedAt+seconds*1000-performance.now(); if(wait>0)await page.waitForTimeout(wait) }
  const button=(name)=>page.getByRole('button',{name,exact:true})
  const card=(text)=>page.locator('article').filter({hasText:text}).first()
  const hold=(locator)=>locator.evaluate(element=>element.scrollIntoView({block:'center',behavior:'instant'}))
  await at(12)
  await button('Explore Demo').click()
  await expect(page.locator('.gap-panel')).toContainText('1h 42m')
  await at(33); await button('30 min').click()
  await expect(page.getByRole('heading',{name:'Riverside photography walk'}).first()).toBeHidden()
  await at(45); await button('Timetable').click()
  const photo=card('Riverside photography walk')
  await expect(photo).toBeVisible()
  await hold(photo)
  await photo.locator('summary').click()
  await at(58); await button('Map').click()
  await expect(page.getByRole('link',{name:'Official opening hours'})).toBeVisible()
  await at(70)
  const report=card('Quiet seats available')
  await hold(report)
  await report.getByRole('button',{name:'Confirm',exact:true}).click()
  await expect(report).toContainText('3 confirmations')
  await at(79); await button('Connect').click()
  const study=card('Cyber security study group')
  await expect(study).toContainText('1 to unlock')
  await at(86); await study.getByRole('button',{name:'Join',exact:true}).click()
  await expect(study).toContainText('Confirmed')
  await at(93); await study.getByRole('button',{name:'Group chat'}).click()
  await at(98); await study.getByRole('textbox',{name:'Message'}).pressSequentially('I can bring my notes.',{delay:48})
  await study.getByRole('button',{name:'Send'}).click()
  await expect(study).toContainText('I can bring my notes.')
  await at(107); const fruit=card('Free fruit at Dreadnought'); await hold(fruit)
  await at(112); await fruit.getByRole('button',{name:'Reserve',exact:true}).click()
  await expect(fruit).toContainText('5 remaining')
  await at(120); const charger=card('USB-C laptop charger'); await hold(charger)
  await charger.getByRole('button',{name:'Offer to lend'}).click()
  await expect(charger).toContainText('Offered')
  await at(127); await button('Now').click(); await button('Set departure reminder').click()
  await expect(page.getByRole('status')).toContainText('Departure reminder set')
  await at(134); await button('Me').click()
  await hold(page.getByRole('heading',{name:'Timetable',exact:true}))
  await at(141); await hold(page.getByRole('heading',{name:'Profile and privacy'}))
  await at(148); await button('BETWEEN home').click()
  await page.screenshot({path:`${dir}/BETWEEN_Thumbnail.png`})
  await at(161)
  await context.close()
  await render(await video.path())
} finally {
  await browser?.close()
  server.kill()
}
