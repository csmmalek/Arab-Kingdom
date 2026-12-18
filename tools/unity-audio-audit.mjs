// File decoding only: NOT Unity import, AudioSource execution, loudness approval or human listening.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {chromium as playwright} from '../.arena/browser/node_modules/playwright-core/index.mjs';
import chromium from '../.arena/browser/node_modules/@sparticuz/chromium/build/index.js';
import {inflate} from '../.arena/browser/node_modules/@sparticuz/chromium/build/lambdafs.js';
const root='unity/ArabKingdom/Assets/ArabKingdom/Resources/Audio/';
const manifest=JSON.parse(fs.readFileSync(root+'manifest.json'));
const libs=await inflate(new URL('../.arena/browser/node_modules/@sparticuz/chromium/bin/al2023.tar.br',import.meta.url).pathname);
const browser=await playwright.launch({args:chromium.args,executablePath:await chromium.executablePath(),headless:true,env:{...process.env,LD_LIBRARY_PATH:libs+'/lib'+(process.env.LD_LIBRARY_PATH?':'+process.env.LD_LIBRARY_PATH:'')}});
try{
 const page=await browser.newPage();
 const files=manifest.files.map(file=>({name:file.file,base64:fs.readFileSync(root+file.file).toString('base64')}));
 const results=await page.evaluate(async files=>{
  const ctx=new AudioContext();const output=[];
  try{for(const file of files){const bytes=Uint8Array.from(atob(file.base64),c=>c.charCodeAt(0));const buffer=await ctx.decodeAudioData(bytes.buffer);let peak=0;for(let c=0;c<buffer.numberOfChannels;c++)for(const v of buffer.getChannelData(c))peak=Math.max(peak,Math.abs(v));output.push({file:file.name,duration:buffer.duration,channels:buffer.numberOfChannels,sampleRate:buffer.sampleRate,peak});}}finally{await ctx.close();}
  return output;
 },files);
 for(const r of results){assert.ok(r.duration>0&&r.duration<15);assert.ok(r.channels>=1&&r.channels<=2);assert.ok(r.peak>0);console.log(`PASS decoded ${r.file} (${r.duration.toFixed(3)}s)`);}
 const report={scope:'Chromium WebAudio decode of bundled unchanged Ogg bytes only. Not Unity import, playback timing, mobile loudness, or human listening approval.',files:results};
 fs.mkdirSync('.arena/unity-audio',{recursive:true});fs.writeFileSync('.arena/unity-audio/report.json',JSON.stringify(report,null,2)+'\n');
}finally{await browser.close();}
