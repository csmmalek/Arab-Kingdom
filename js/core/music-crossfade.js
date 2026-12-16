// At most two HTMLAudio decks. No synthesis, effects ducking or source replacement mid-fade.
export class MusicCrossfade{
 constructor({makeAudio=()=>new Audio(),now=()=>performance.now(),raf=fn=>requestAnimationFrame(fn),cancel=id=>cancelAnimationFrame(id),duration=1400,onNext=()=>{},onError=()=>{}}={}){Object.assign(this,{makeAudio,now,raf,cancel,duration,onNext,onError});this.current=null;this.outgoing=null;this.frame=null;this.serial=0;this.target=.4;this.fading=false;this.suspended=false;}
 disposeDeck(deck){if(!deck)return;deck.pause();deck.removeAttribute('src');deck.load();}
 stopFade(){if(this.frame!==null)this.cancel(this.frame);this.frame=null;this.fading=false;}
 setLevel(level,{immediate=true}={}){
  const previous=this.target;this.target=Math.max(0,Math.min(1,level));const ratio=previous>0?this.target/previous:0;
  if(this.outgoing)this.outgoing.volume=Math.min(1,this.outgoing.volume*ratio);
  if(this.fading){this.fadeFrom=Math.min(1,(this.fadeFrom||0)*ratio);if(this.current)this.current.volume=Math.min(1,this.current.volume*ratio);}
  else if(immediate&&this.current)this.current.volume=this.target;
 }

 async play(url,{force=false}={}){
  this.suspended=false;
  if(this.current?.getAttribute('src')===url&&!force){this.current.play().catch(()=>{});return;}
  const ticket=++this.serial;this.stopFade();
  if(this.outgoing&&this.current?.volume<this.outgoing.volume){this.disposeDeck(this.current);this.current=this.outgoing;this.outgoing=null;}
  this.disposeDeck(this.outgoing);this.outgoing=this.current;
  const next=this.makeAudio();this.current=next;next.preload='auto';next.src=url;next.loop=false;next.volume=0;let advanced=false;
  const advance=()=>{if(advanced||this.suspended||this.current!==next)return;advanced=true;this.onNext();};
  next.addEventListener('timeupdate',()=>{if(!next.paused&&Number.isFinite(next.duration)&&next.duration>this.duration/1000+1&&next.duration-next.currentTime<=this.duration/1000)advance();});
  next.addEventListener('ended',advance);
  next.addEventListener('error',()=>{if(this.current===next&&!this.suspended)this.onError(url);});
  try{await next.play();}catch{
   if(ticket!==this.serial)return;
   this.disposeDeck(next);this.current=this.outgoing;this.outgoing=null;if(this.current)this.current.volume=this.target;return;
  }
  if(ticket!==this.serial||this.suspended)return;
  const old=this.outgoing,start=this.now();this.fadeFrom=old?.volume||0;this.fading=true;
  const tick=()=>{if(ticket!==this.serial||this.suspended)return;const t=Math.max(0,Math.min(1,(this.now()-start)/this.duration));
   next.volume=this.target*t;if(old)old.volume=this.fadeFrom*(1-t);
   if(t<1)this.frame=this.raf(tick);else{this.frame=null;this.fading=false;this.disposeDeck(old);if(this.outgoing===old)this.outgoing=null;}
  };tick();
 }
 pause(){this.suspended=true;this.serial++;this.stopFade();this.disposeDeck(this.outgoing);this.outgoing=null;this.current?.pause();if(this.current)this.current.volume=this.target;}
}
