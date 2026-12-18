// Presentation clock only. No purchase, reward roll or inventory mutation.
export const CHEST_STATES=Object.freeze(['IDLE','ACTIVATION','CHARGING','SHAKE','UNLOCK','OPENING','LIGHT_BURST','EXPLOSION','REWARD_RISING','REWARD_REVEAL','CELEBRATION','CLAIM']);
export const DEFAULT_TIMINGS=Object.freeze({ACTIVATION:180,CHARGING:700,SHAKE:500,UNLOCK:420,OPENING:650,LIGHT_BURST:180,EXPLOSION:360,REWARD_RISING:650,REWARD_REVEAL:900});
export class ChestAnimationController{
 constructor({timings={},reducedMotion=false,onState=()=>{}}={}){
  this.timings={...DEFAULT_TIMINGS,...timings};
  if(Object.keys(this.timings).some(k=>!Object.hasOwn(DEFAULT_TIMINGS,k))||Object.values(this.timings).some(v=>!Number.isFinite(v)||v<0))throw Error('INVALID_OPENING_TIMINGS');
  this.reducedMotion=reducedMotion;this.onState=onState;this.state='IDLE';this.elapsed=0;this.paused=false;this.disposed=false;
 }
 enter(state){this.state=state;this.elapsed=0;this.onState(state);}
 activate(){if(this.disposed||this.state!=='IDLE')return false;this.enter(this.reducedMotion?'REWARD_REVEAL':'ACTIVATION');return true;}
 update(deltaMs){
  if(this.disposed||this.paused||!Number.isFinite(deltaMs)||deltaMs<0)return;
  let left=Math.min(deltaMs,100); // Never race through a whole cinematic after a stalled/hidden frame.
  while(Object.hasOwn(this.timings,this.state)){
   const remaining=Math.max(0,this.timings[this.state]-this.elapsed);
   if(left<remaining){this.elapsed+=left;return;}
   left-=remaining;this.enter(CHEST_STATES[CHEST_STATES.indexOf(this.state)+1]);
   if(this.disposed||this.paused)return;
  }
 }
 skip(){if(this.disposed||['IDLE','CELEBRATION','CLAIM'].includes(this.state))return false;this.enter('CELEBRATION');return true;}
 claim(){if(this.disposed||!['REWARD_REVEAL','CELEBRATION'].includes(this.state))return false;this.enter('CLAIM');return true;}
 pause(){this.paused=true;}
 resume(){if(!this.disposed)this.paused=false;}
 dispose(){this.disposed=true;this.onState=()=>{};}
}
