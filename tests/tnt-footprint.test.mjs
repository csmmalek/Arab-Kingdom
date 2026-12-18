import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../js/core/engine.js';
const level={id:1,seed:7,moves:20,colors:['lion','hexagon','diamond','pearl','crown'],voids:[],blockers:[],goals:[{type:'lion',count:99}],keys:0,specials:[]};
test('single bomb affects its own cell and twenty-four neighbours in the approved 5x5 footprint',()=>{
 for(const origin of [27,0,63]){
  const g=new Game(level,1),before=g.cells.map(c=>c.piece?.id),ctx=g.newCtx();
  g.fire({i:origin,special:'tnt'},ctx);
  assert.equal(ctx.fx.find(f=>f.type==='blast').radius,2);
  for(let i=0;i<64;i++){
   const inside=Math.abs(i%8-origin%8)<=2&&Math.abs(Math.floor(i/8)-Math.floor(origin/8))<=2;
   assert.equal(g.cells[i].piece===null,inside,`origin ${origin} cell ${i}`);
   if(!inside)assert.equal(g.cells[i].piece.id,before[i]);
  }
  assert.equal(ctx.fx.filter(f=>f.type==='pop').length,origin===27?25:9);
 }
});
