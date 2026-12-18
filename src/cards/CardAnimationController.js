export class CardAnimationController{
 constructor(){this.index=0;this.time=0;this.flipped=false;}
 next(count){if(this.index+1>=count)return false;this.index++;this.time=0;this.flipped=false;return true;}
 update(dt){this.time=Math.min(1,this.time+Math.max(0,Math.min(.1,dt))*1.6);return this.time;}
 flip(){if(this.flipped)return false;this.flipped=true;this.time=0;return true;}
}
