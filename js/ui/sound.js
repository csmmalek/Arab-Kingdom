import {MusicCrossfade} from '../core/music-crossfade.js';
import {GAMEPLAY_MUSIC} from '../config/gameplay-music.js';
import {createMusicPlaylist} from '../core/music-playlist.js';
// Decoded WebAudio buffers: no HTMLAudio cloning/decoding on every impact.
import { SOUNDS } from '../config/sounds.js';
import { AUDIO_MIX } from '../config/audio-mix.js';
import { db, log, save } from './store.js';
const volume=(key)=>{const n=Number(db.settings[key]??1);return Number.isFinite(n)?Math.max(0,Math.min(1,n)):1;};
class SoundManager {
  musicScene='lobby';musicUrl='';gameplayPlaylist=createMusicPlaylist(GAMEPLAY_MUSIC.map(t=>t.url));failedMusic=new Set();
  background=false; cache=new Map(); last={}; generation=0; masterVolume=.82; ctx=null; master=null; active=new Set(); loops=new Map();
  get music(){return this.musicMixer.current;}
  constructor(){
    this.musicMixer=new MusicCrossfade({onNext:()=>{if(this.background||document.hidden||!db.settings.music)return;if(this.musicScene==='gameplay')this.nextGameplayMusic();else this.musicMixer.play(SOUNDS.music,{force:true});},onError:url=>{
      if(this.musicScene!=='gameplay'||this.background||!db.settings.music)return;
      this.failedMusic.add(url);log('gameplay music unavailable');const available=GAMEPLAY_MUSIC.map(t=>t.url).filter(u=>!this.failedMusic.has(u));
      if(available.length){this.musicUrl=available[0];this.syncMusic();}
    }});
    document.addEventListener('pointerdown',()=>this.unlock(),{passive:true,capture:true});
    document.addEventListener('visibilitychange',()=>{if(document.hidden)this.suspend();else this.foreground();});
    window.addEventListener('pagehide',()=>this.suspend());
    window.addEventListener('pageshow',()=>{if(!document.hidden)this.foreground();});
    window.addEventListener('blur',()=>this.suspend());
    window.addEventListener('focus',()=>{if(!document.hidden)this.foreground();});
    // Hybrid WebViews can dispatch these lifecycle events as well.
    document.addEventListener('pause',()=>this.suspend());
    document.addEventListener('resume',()=>{if(!document.hidden)this.foreground();});
  }
  suspend(){this.background=true;this.musicMixer.pause();this.stopAll();if(this.ctx?.state==='running')this.ctx.suspend().catch(()=>{});}
  foreground(){this.background=false;this.syncMusic();}
  context(){
    if(this.ctx)return this.ctx;
    try{
      const Context=globalThis.AudioContext||globalThis.webkitAudioContext;if(!Context)return null;
      this.ctx=new Context({latencyHint:'interactive'});
      const compressor=this.ctx.createDynamicsCompressor();compressor.threshold.value=-12;compressor.knee.value=16;compressor.ratio.value=4;compressor.attack.value=.003;compressor.release.value=.16;
      this.master=this.ctx.createGain();this.master.gain.value=this.masterVolume*volume('masterVolume')*volume('sfxVolume');this.master.connect(compressor);compressor.connect(this.ctx.destination);
    }catch{this.ctx=null;}
    return this.ctx;
  }
  unlock(){if(!this.background&&!document.hidden&&this.context()?.state==='suspended')this.ctx.resume().catch(()=>{});}
  load(name){
    const url=SOUNDS[name];if(!url||name==='music')return Promise.resolve(null);
    if(this.cache.has(url))return this.cache.get(url);
    const ctx=this.context();if(!ctx)return Promise.resolve(null);
    const promise=fetch(url).then(r=>{if(!r.ok)throw new Error('AUDIO_HTTP');return r.arrayBuffer();}).then(bytes=>ctx.decodeAudioData(bytes)).catch(()=>{log(`sound failed: ${name}`);return null;});
    this.cache.set(url,promise);return promise;
  }
  preload(){return Promise.all(Object.keys(SOUNDS).filter(n=>n!=='music'&&AUDIO_MIX[n]?.enabled!==false).map(n=>this.load(n)));}
  voice(name,buffer,{pitch=1,volume=1,loop=false}={}){
    if(AUDIO_MIX[name]?.enabled===false)return null;
    const ctx=this.context();if(!ctx||!buffer||this.background||document.hidden||!db.settings.sfx)return null;
    const mix=AUDIO_MIX[name]||{gain:.45};
    if(mix.priority){for(const handle of [...this.active])if(!handle.priority)handle.stop();}
    while(this.active.size>=10){const oldest=[...this.active].find(h=>!h.priority);if(!oldest)return null;oldest.stop();}
    const source=ctx.createBufferSource(),gain=ctx.createGain();source.buffer=buffer;source.loop=loop;source.playbackRate.value=Math.max(.8,Math.min(1.2,pitch));source.connect(gain);gain.connect(this.master);
    const now=ctx.currentTime,level=mix.gain*Math.max(0,Math.min(1,volume));gain.gain.setValueAtTime(.0001,now);gain.gain.linearRampToValueAtTime(level,now+.006);
    if(!loop&&mix.maxSeconds&&buffer.duration>mix.maxSeconds){const end=now+mix.maxSeconds/source.playbackRate.value;gain.gain.setValueAtTime(level,Math.max(now+.008,end-.05));gain.gain.linearRampToValueAtTime(.0001,end);}
    let stopped=false;
    const handle={priority:!!mix.priority,stop:()=>{if(stopped)return;stopped=true;this.active.delete(handle);gain.gain.cancelScheduledValues(ctx.currentTime);gain.gain.setTargetAtTime(.0001,ctx.currentTime,.008);try{source.stop(ctx.currentTime+.04);}catch{}this.duck();}};
    source.onended=()=>{this.active.delete(handle);source.disconnect();gain.disconnect();this.duck();};this.active.add(handle);if(loop)source.start();else source.start(0,0,Math.min(buffer.duration,mix.maxSeconds??buffer.duration));this.duck();return handle;
  }
  play(name,{pitch=1,volume=1}={}){
    if(AUDIO_MIX[name]?.enabled===false||this.background||!db.settings.sfx||document.hidden)return;
    const now=performance.now(),mix=AUDIO_MIX[name]||{gap:70};
    if(this.last[name]!==undefined&&now-this.last[name]<mix.gap)return;
    this.last[name]=now;const generation=this.generation;this.unlock();
    // Pending sounds may start briefly late during first preload, never seconds after an impact.
    this.load(name).then(buffer=>{if(generation===this.generation&&performance.now()-now<220)this.voice(name,buffer,{pitch,volume});});
  }
  startLoop(key,name='propellerLoop',{volume=1}={}){
    if(AUDIO_MIX[name]?.enabled===false||AUDIO_MIX[name]?.loop!==true||this.background||!db.settings.sfx||document.hidden)return()=>{};
    this.stopLoop(key);const record={handle:null,cancelled:false};this.loops.set(key,record);this.unlock();
    this.load(name).then(buffer=>{if(!record.cancelled)record.handle=this.voice(name,buffer,{loop:true,volume});});
    return()=>this.stopLoop(key);
  }
  stopLoop(key){const record=this.loops.get(key);if(!record)return;record.cancelled=true;record.handle?.stop();this.loops.delete(key);}
  stopAll(){this.generation++;for(const key of [...this.loops.keys()])this.stopLoop(key);for(const handle of [...this.active])handle.stop();}
  // Fixed background level: effects no longer lower and raise music.
  duck(){this.musicMixer.setLevel((this.musicScene==='gameplay'?.4:.3)*volume('masterVolume')*volume('musicVolume'),{immediate:this.music?.getAttribute('src')===(this.musicUrl||SOUNDS.music)});}
  syncVolumes(){if(this.master)this.master.gain.setTargetAtTime(this.masterVolume*volume('masterVolume')*volume('sfxVolume'),this.ctx.currentTime,.015);this.duck();if(!db.settings.sfx)this.stopAll();}
  setMusicScene(scene,{newRound=false}={}){
    scene=scene==='gameplay'?'gameplay':'lobby';
    if(scene===this.musicScene&&!newRound)return;
    this.musicScene=scene;this.failedMusic.clear();
    this.musicUrl=scene==='gameplay'?this.gameplayPlaylist.next():SOUNDS.music;
    this.syncMusic();
  }
  nextGameplayMusic(){
    if(this.musicScene!=='gameplay')return;
    this.musicUrl=this.gameplayPlaylist.next();this.syncMusic();
  }
  syncMusic(){
    this.syncVolumes();
    if(!document.hidden)this.unlock();
    if(this.background||document.hidden||!db.settings.sfx)this.stopAll();
    if(this.background||document.hidden||!db.settings.music||!SOUNDS.music){this.musicMixer.pause();return;}
    const url=this.musicUrl||SOUNDS.music;
    this.musicMixer.play(url);
  }
  toggleMusic(){db.settings.music=!db.settings.music;save();this.syncMusic();return db.settings.music;}
  setVolume(value){db.settings.masterVolume=Math.max(0,Math.min(1,Number(value)||0));this.syncVolumes();}
  vibrate(ms=15){if(db.settings.vibration)navigator.vibrate?.(ms);}
}
export const sound=new SoundManager();
