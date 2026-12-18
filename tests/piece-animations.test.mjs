import test from 'node:test';import assert from 'node:assert/strict';
import {createPieceAnimations} from '../js/ui/piece-animations.js';
import {readFileSync} from 'node:fs';
function node(){return {animate(){return {cancelled:false,cancel(){this.cancelled=true;}};},getAnimations(){throw Error('Must never force computed animation enumeration');}};}
test('new movement cancels only the owned handle without animation/style enumeration',()=>{const own=createPieceAnimations(),n=node(),a=own.animate(n,[],{}),b=own.animate(n,[],{});assert.equal(a.cancelled,true);assert.equal(b.cancelled,false);assert.equal(own.size,1);a.onfinish();assert.equal(own.size,1);b.onfinish();assert.equal(own.size,0);});
test('filled impact remains tracked until removal; disposal releases all board animations',()=>{const own=createPieceAnimations(),a=node(),b=node(),one=own.animate(a,[],{fill:'forwards'}),two=own.animate(b,[],{});assert.equal(own.size,2);own.cancel(a);assert.equal(one.cancelled,true);own.dispose();assert.equal(two.cancelled,true);assert.equal(own.size,0);});
test('gameplay hot path does not enumerate animations or repeat a CSS pop after impact',()=>{const s=readFileSync('js/ui/game-view.js','utf8');assert.doesNotMatch(s,/\.getAnimations\s*\(/);assert.doesNotMatch(s,/classList\.add\('pop'\)/);assert.doesNotMatch(s,/boxShadow:'inset 0 0 22px/);});
