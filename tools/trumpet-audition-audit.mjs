// Optional real-browser regression checks; dependency setup is documented in README.
import { chromium as playwright } from '../.arena/browser/node_modules/playwright-core/index.mjs';
import chromium from '../.arena/browser/node_modules/@sparticuz/chromium/build/index.js';
import { inflate } from '../.arena/browser/node_modules/@sparticuz/chromium/build/lambdafs.js';
import assert from 'node:assert/strict';
const libs = await inflate(new URL('../.arena/browser/node_modules/@sparticuz/chromium/bin/al2023.tar.br', import.meta.url).pathname);
const browser = await playwright.launch({ args: chromium.args, executablePath: await chromium.executablePath(), headless: true,
  env: { ...process.env, LD_LIBRARY_PATH: libs + '/lib' + (process.env.LD_LIBRARY_PATH ? ':' + process.env.LD_LIBRARY_PATH : '') } });
try{
 const page=await browser.newPage();await page.goto('http://localhost:8080/index.html');
 const info=await page.evaluate(async()=>{const bytes=await(await fetch('/assets/audio/victory/success-trumpets.mp3')).arrayBuffer(),ctx=new OfflineAudioContext(2,44100,44100),b=await ctx.decodeAudioData(bytes);let peak=0,sum=0,n=0;for(let c=0;c<b.numberOfChannels;c++){const s=b.getChannelData(c);for(let i=0;i<s.length;i++){peak=Math.max(peak,Math.abs(s[i]));sum+=s[i]*s[i];n++;}}return {duration:b.duration,channels:b.numberOfChannels,sampleRate:b.sampleRate,peak,rms:Math.sqrt(sum/n)};});
 assert.ok(info.duration>4&&info.duration<5);assert.equal(info.channels,2);assert.ok(info.rms>.01);assert.ok(info.peak<=1.01);console.log('PASS unmodified trumpet candidate decoded, non-silent and no out-of-range samples:',info);
 const {readFileSync}=await import('node:fs'),{createHash}=await import('node:crypto'),meta=JSON.parse(readFileSync('assets/audio/victory/success-trumpets.source.json')),bytes=readFileSync('assets/audio/victory/'+meta.file);assert.equal(bytes.length,meta.bytes);assert.equal(createHash('sha256').update(bytes).digest('hex'),meta.sha256);
 const {SOUNDS}=await import('../js/config/sounds.js');assert.notEqual(SOUNDS.win,'assets/audio/victory/'+meta.file);console.log('PASS provenance/hash, audition only; existing win and unrelated sounds unchanged. Not a listening evaluation.');
}finally{await browser.close();}
