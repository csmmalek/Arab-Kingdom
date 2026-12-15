// Network uncertainty is not a transaction rejection. Callers retain durable
// request IDs on timeout and retry the same server receipt, never a new debit.
export function boundedRequest(request,ms=12000){
 let timer;const controller=new AbortController();
 const task=typeof request?.abortSignal==='function'?request.abortSignal(controller.signal):request;
 return Promise.race([task,new Promise((_,reject)=>{timer=setTimeout(()=>{const error=Object.assign(Error('CLOUD_TIMEOUT'),{code:'CLOUD_TIMEOUT'});reject(error);controller.abort();},ms);})]).finally(()=>clearTimeout(timer));
}
