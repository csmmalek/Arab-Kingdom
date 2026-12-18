import {sound} from '../../js/ui/sound.js';
// Scoped adapter to the existing downloaded-recording mixer, not another context.
const layers={ACTIVATION:[['click',.6]],CHARGING:[['zap',.5]],SHAKE:[['chestShake',.65]],UNLOCK:[['chestLatch',.75],['chestLock',.45]],OPENING:[['chestCreak',.7],['chestHinge',.4]],LIGHT_BURST:[['lightBurst',.55]],EXPLOSION:[['blast',.38]],REWARD_RISING:[['reward',.55]],REWARD_REVEAL:[['create',.7]],CLAIM:[['reward',.65]]};
export class AudioManager{
 constructor({cards=false}={}){this.cards=cards;this.handles=new Set();this.dead=false;this.epoch=0;}
 preload(){return Promise.all([...new Set([...Object.values(layers).flat().map(x=>x[0]),...(this.cards?['packHandle','packTear','packSlide','cardSlide','cardFlip','cardCollect']:[])])].map(n=>sound.load(n)));}
 event(state,{power=1}={}){if(this.dead)return;const epoch=this.epoch,at=performance.now();const cardLayers={ACTIVATION:[['packHandle',.8]],UNLOCK:[['packTear',.9]],OPENING:[['packSlide',.8]],REWARD_RISING:[['cardSlide',.8]],REWARD_REVEAL:[['cardFlip',.75]],CLAIM:[['cardCollect',.8]]};for(const [name,volume] of (this.cards?cardLayers[state]||layers[state]:layers[state])||[])sound.load(name).then(b=>{if(this.dead||epoch!==this.epoch||performance.now()-at>180)return;const h=sound.voice(name,b,{volume:Math.min(1,volume*power)});if(h)this.handles.add(h);});}
 stop(){this.epoch++;for(const h of this.handles)h.stop();this.handles.clear();}
 dispose(){this.dead=true;this.stop();}
}
