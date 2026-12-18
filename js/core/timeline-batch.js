// One timer for a presentation wave, instead of one timer per piece/effect.
// Quantize deadlines upward: visuals may be <=8ms later, never before impact.
export function createTimelineBatch(clock=globalThis,now=()=>performance.now()){
 const queue=[];let timer=null,dead=false,sequence=0;
 const clear=()=>{if(timer!==null){clock.clearTimeout(timer);timer=null;}};
 const arm=()=>{clear();if(dead||!queue.length)return;timer=clock.setTimeout(flush,Math.max(0,queue[0].at-now()));};
 function flush(){timer=null;if(dead)return;const time=now(),ready=[];while(queue.length&&queue[0].at<=time)ready.push(queue.shift());
  try{for(const task of ready){if(dead)break;task.fn();}}finally{arm();}
 }
 return {schedule(fn,delay=0){if(dead)return;const at=Math.ceil((now()+Math.max(0,delay))/8)*8;
  queue.push({at,fn,id:sequence++});queue.sort((a,b)=>a.at-b.at||a.id-b.id);if(queue[0].id===sequence-1)arm();},
  dispose(){dead=true;clear();queue.length=0;},get pending(){return queue.length;}};
}
