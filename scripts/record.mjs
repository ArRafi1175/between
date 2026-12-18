import { chromium, expect } from '@playwright/test'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { spawn, execFileSync } from 'node:child_process'
import { performance } from 'node:perf_hooks'
import { cues } from './captions.mjs'

const dir = 'deliverables'
const length = 160
await mkdir(dir,{recursive:true})
const server = spawn(process.execPath,['scripts/serve.mjs'],{stdio:'inherit',env:{...process.env,PORT:'3011'}})
let browser
const time = (seconds, mark) => `00:${String(Math.floor(seconds/60)).padStart(2,'0')}:${String(seconds%60).padStart(2,'0')}${mark}000`
const subtitles = mark => cues.map(([start,first,second],i) =>
  `${mark===','?i+1+'\n':''}${time(start,mark)} --> ${time(cues[i+1]?.[0]??length,mark)}\n${first}\n${second}\n`).join('\n')
function ffmpeg(args) { execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-y',...args],{stdio:'inherit'}) }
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
  // Video starts before navigation. Align the export to the loaded landing page.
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
  await video.saveAs(`${dir}/walkthrough.webm`)
  const rawDuration=Number(execFileSync('ffprobe',['-v','error','-show_entries','format=duration','-of','csv=p=0',`${dir}/walkthrough.webm`],{encoding:'utf8'}).trim())
  const offset=Math.max(0,rawDuration-161)
  await writeFile(`${dir}/BETWEEN_Captions.srt`,subtitles(','))
  await writeFile(`${dir}/BETWEEN_Captions.vtt`,'WEBVTT\n\n'+subtitles('.'))
  const actions=['Landing and break preview','Now and countdown','Short break and restored timetable','Campus map and report vote','Join, confirm and use group chat','Reserve fruit and offer a charger','Departure reminder, timetable and profile','Landing and wordmark']
  const cuts=[0,12,32,58,79,108,127,148]
  const voiceover=['# BETWEEN voiceover','Read the following lines in first person over the clean film. Pause after each cue and use the remaining time to let the screen action settle.','']
  cuts.forEach((start,i)=>{
    voiceover.push(`## ${time(start,'.').slice(3,8)} – ${time(cuts[i+1]??length,'.').slice(3,8)}`,`Visible action · ${actions[i]}`,'')
    cues.filter(([second])=>second>=start&&second<(cuts[i+1]??length)).forEach(([second,a,b])=>voiceover.push(`**${time(second,'.').slice(3,8)}** ${a} ${b} *[pause]*`,''))
  })
  await writeFile(`${dir}/BETWEEN_Voiceover.md`,voiceover.join('\n'))
  const format=['-t',String(length),'-an','-r','30','-c:v','libx264','-preset','fast','-crf','18','-pix_fmt','yuv420p','-movflags','+faststart']
  await readFile(`${dir}/walkthrough.webm`)
  ffmpeg(['-ss',String(offset),'-i',`${dir}/walkthrough.webm`,...format,`${dir}/BETWEEN_Clean.mp4`])
  ffmpeg(['-i',`${dir}/BETWEEN_Clean.mp4`,'-vf',`subtitles=${dir}/BETWEEN_Captions.srt:force_style='FontName=Arial,FontSize=16,Bold=1,BackColour=&H00111111,BorderStyle=3,Outline=1,Alignment=2,MarginV=16'`,...format,`${dir}/BETWEEN_Captioned.mp4`])
} finally {
  await browser?.close()
  server.kill()
}
