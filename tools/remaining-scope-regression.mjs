// Source/browser/SQL checks only. Deliberately does not build web or Android.
import {spawn} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
const checks=[
 ['unit',['--test','tests/*.test.mjs']],
 ...['level-config-sql','level-layout-sql','event-rules-sql','staff-sql','inbox-sql','social-sql','vault-sql','supabase-cutover','action-audio','audio','music-playlist','game-feel','hero-fx','mobile-dialog','local-round','offline-primary','recovery','human-acceptance','licensed-scenes','restoration-regions','home-reset'].map(name=>[name,[`tools/${name}-audit.mjs`]])
];
const output=path.resolve('.arena/remaining-scope-regression');fs.mkdirSync(output,{recursive:true});
const report={startedAt:new Date().toISOString(),scope:'Synthetic SQL, mocked browser and source tests; not live accounts, listening or physical devices.',buildPerformed:false,checks:[]};
function run(name,args){return new Promise(resolve=>{
 const log=fs.createWriteStream(path.join(output,`${name}.log`));const start=Date.now();
 const p=spawn(process.execPath,args,{stdio:['ignore','pipe','pipe'],detached:true});p.stdout.pipe(log);p.stderr.pipe(log);
 let timedOut=false;const timer=setTimeout(()=>{timedOut=true;try{process.kill(-p.pid,'SIGKILL');}catch{}},180000);
 p.on('error',error=>{log.write(String(error));});p.on('close',(code,signal)=>{clearTimeout(timer);log.end();resolve({name,status:code===0&&!timedOut?'pass':'fail',code,signal,timedOut,durationMs:Date.now()-start,log:`.arena/remaining-scope-regression/${name}.log`});});
 });}
// Sequential browser processes avoid contaminating performance evidence by contention.
for(const[name,args]of checks){console.log(`RUN ${name}`);const result=await run(name,args);report.checks.push(result);console.log(`${result.status.toUpperCase()} ${name} (${result.durationMs} ms)`);fs.writeFileSync(path.join(output,'report.json'),JSON.stringify(report,null,2)+'\n');}
report.finishedAt=new Date().toISOString();report.passed=report.checks.filter(x=>x.status==='pass').length;report.failed=report.checks.length-report.passed;fs.writeFileSync(path.join(output,'report.json'),JSON.stringify(report,null,2)+'\n');
console.log(`${report.passed}/${checks.length} checks passed; report: .arena/remaining-scope-regression/report.json`);process.exitCode=report.failed?1:0;
