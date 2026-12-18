// A new input may schedule its own swap resolution early, never shorten the
// existing gravity/cascade barrier for already animating regions.
export function createCascadeClock(){
 let barrier=0,swapReady=0;
 return {reserve(until){barrier=Math.max(barrier,until);},swap(until){swapReady=Math.max(swapReady,until);},
  due(phase,now){return Math.max(now,phase==='resolveSwap'?swapReady:barrier);},get barrier(){return barrier;},reset(){barrier=swapReady=0;}};
}
