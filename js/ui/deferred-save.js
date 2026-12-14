// Checkpoint serialization/localStorage must not run in pointer or render handlers.
// Hide/exit bypass the idle queue so the latest state is durable before leaving.
export function deferredSave(write,win=globalThis){
 let pending=null;
 const cancel=()=>{if(pending===null)return;if(win.cancelIdleCallback)win.cancelIdleCallback(pending);else win.clearTimeout(pending);pending=null;};
 const flush=()=>{cancel();write();};
 return {schedule(){if(pending!==null)return;const run=()=>{pending=null;write();};pending=win.requestIdleCallback?win.requestIdleCallback(run,{timeout:1200}):win.setTimeout(run,200);},flush,cancel};
}
