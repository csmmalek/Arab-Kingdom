import test from 'node:test';
import assert from 'node:assert/strict';
import {visibleFxJobs} from '../js/core/fx-render-budget.js';
test('helper chain render cost is bounded without modifying authoritative effect jobs',()=>{
 const jobs=Array.from({length:64},(_,cell)=>({fx:{type:'blast',cell,radius:2},at:cell,duration:800}));const before=structuredClone(jobs);
 assert.equal(visibleFxJobs(jobs).length,4);assert.equal(visibleFxJobs(jobs,true).length,2);assert.deepEqual(jobs,before);
});
test('ambient budget cannot suppress primary helper visuals; duplicate lane draws coalesce',()=>{
 const jobs=[...Array.from({length:20},(_,cell)=>({fx:{type:'match',cell}})),{fx:{type:'zap',from:0}},{fx:{type:'row',r:3}},{fx:{type:'row',r:3}}];
 const selected=visibleFxJobs(jobs);assert.equal(selected.filter(j=>j.fx.type==='match').length,6);assert.equal(selected.filter(j=>j.fx.type==='row').length,1);assert.ok(selected.some(j=>j.fx.type==='zap'));
});
