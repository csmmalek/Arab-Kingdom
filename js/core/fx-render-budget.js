// Presentation-only sampling: engine effects, hit times and rewards are untouched.
// Bound fill-rate during light+TNT/rocket chains; never let ambient sparks evict
// the main helper reveal. Jobs still expire on their original wall-clock time.
export function visibleFxJobs(jobs,low=false){
 const limits={blast:low?2:4,row:low?3:6,col:low?3:6,zap:low?1:2,match:low?3:6};
 const counts={},seen=new Set();return jobs.filter(job=>{
  const f=job.fx,type=f.type;
  const key=type==='row'?`r:${f.r}:${f.from??''}`:type==='col'?`c:${f.c}:${f.from??''}`:null;
  if(key&&seen.has(key))return false;if(key)seen.add(key);
  counts[type]=(counts[type]||0)+1;return counts[type]<=(limits[type]??4);
 });
}
