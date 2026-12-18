import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { cues } from './captions.mjs'

const outputs=['deliverables/BETWEEN_Clean.mp4','deliverables/BETWEEN_Captioned.mp4']
const cuts=[]
for (const file of outputs) {
  const probe=JSON.parse(execFileSync('ffprobe',[
    '-v','error','-show_entries','stream=codec_type,codec_name,width,height,r_frame_rate,pix_fmt,nb_frames:format=duration',
    '-of','json',file,
  ],{encoding:'utf8'}))
  assert.deepEqual(probe.streams,[{
    codec_name:'h264',codec_type:'video',width:1920,height:1080,pix_fmt:'yuv420p',r_frame_rate:'30/1',nb_frames:'4800',
  }])
  assert.equal(Number(probe.format.duration),160)
  const data=await readFile(file)
  assert.ok(data.indexOf('moov')>0 && data.indexOf('moov')<data.indexOf('mdat'))
  execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-xerror','-i',file,'-f','null','-'],{stdio:'inherit'})
  const scenes=spawnSync('ffmpeg',[
    '-hide_banner','-v','info','-i',file,'-vf',"crop=1920:850:0:0,select='gt(scene,0.09)',showinfo",
    '-an','-f','null','-',
  ],{stdio:['ignore','ignore','pipe'],encoding:'utf8'})
  assert.equal(scenes.status,0)
  cuts.push([...scenes.stderr.matchAll(/pts_time:([\d.]+)/g)].map(match=>Number(match[1])))
  console.log(`${file}: 160 seconds, 1920×1080, 30 fps, H.264, yuv420p, fast-start, 1 video stream, full decode passed`)
}
for (const second of [12,58,79,127,134,148]) {
  const [clean,captioned]=cuts.map(times=>times.find(time=>Math.abs(time-second)<.5))
  assert.ok(clean!==undefined && captioned!==undefined,`Missing cut near ${second}s`)
  assert.ok(Math.abs(clean-captioned)<=1/30,`Mismatched cut near ${second}s`)
}
console.log('Six major edit transitions match within one frame.')
const frames=[5,25,39,54,75,102,117,142,156].map(second=>`eq(n,${second*30})`).join('+')
execFileSync('ffmpeg',[
  '-hide_banner','-loglevel','error','-y','-i',outputs[1],'-vf',`select='${frames}',scale=640:360,tile=3x3`,
  '-frames:v','1','deliverables/review.png',
],{stdio:'inherit'})
const lines=cues.flatMap(cue=>cue.slice(1))
const words=lines.join(' ').trim().split(/\s+/).length
assert.ok(words>=290 && words<=330)
assert.ok(lines.every(line=>line.length<=42))
console.log(`${words} scripted words. Every caption line is at most 42 characters.`)
