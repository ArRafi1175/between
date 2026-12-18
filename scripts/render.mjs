import { writeFile } from 'node:fs/promises'
import { execFileSync, spawnSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'
import { cues } from './captions.mjs'

const dir='deliverables'
const length=160
const time=(seconds,mark)=>`00:${String(Math.floor(seconds/60)).padStart(2,'0')}:${String(seconds%60).padStart(2,'0')}${mark}000`
const subtitles=mark=>cues.map(([start,first,second],i)=>
  `${mark===','?i+1+'\n':''}${time(start,mark)} --> ${time(cues[i+1]?.[0]??length,mark)}\n${first}\n${second}\n`).join('\n')

export async function render(recording) {
  // The landing is static until Explore Demo. Align its observed cut to 00:12.
  const detected=spawnSync('ffmpeg',[
    '-hide_banner','-v','info','-i',recording,'-t','20','-vf',"select='gt(scene,0.09)',showinfo",'-an','-f','null','-',
  ],{stdio:['ignore','ignore','pipe'],encoding:'utf8'})
  if(detected.status!==0)throw Error(detected.stderr||'Could not analyse recording.')
  await finish(recording,detected.stderr)
}

async function finish(recording, diagnostics) {
  const cuesDetected=[...diagnostics.matchAll(/pts_time:([\d.]+)/g)].map(match=>Number(match[1]))
  const firstCut=cuesDetected.find(at=>at>=11 && at<18)
  if (firstCut===undefined) throw Error('Could not locate the Explore Demo cut in the recording.')
  const offset=Math.max(0,firstCut-12)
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
  const settings=['-t',String(length),'-an','-r','30','-c:v','libx264','-preset','fast','-crf','18','-pix_fmt','yuv420p','-movflags','+faststart']
  const ffmpeg=args=>execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-y',...args],{stdio:'inherit'})
  ffmpeg(['-ss',String(offset),'-i',recording,...settings,`${dir}/BETWEEN_Clean.mp4`])
  ffmpeg(['-i',`${dir}/BETWEEN_Clean.mp4`,'-vf',`subtitles=${dir}/BETWEEN_Captions.srt:force_style='FontName=Arial,FontSize=13,Bold=1,BackColour=&H00111111,BorderStyle=3,Outline=1,Alignment=2,MarginV=9'`,...settings,`${dir}/BETWEEN_Captioned.mp4`])
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  await render(process.argv[2])
}
