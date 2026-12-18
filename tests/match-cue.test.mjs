import test from 'node:test';
import assert from 'node:assert/strict';
import {matchCue,PIECE_TINT} from '../js/ui/match-cue.js';
test('cascade audio rises gently, caps pitch, and resets on the next move',()=>{const cue=matchCue();assert.equal(cue.next(20).pitch,1);assert.ok(cue.next(20).pitch>1);for(let i=0;i<50;i++)assert.ok(cue.next(20).pitch<=1.18);assert.equal(cue.next(19).pitch,1);assert.equal(Object.keys(PIECE_TINT).length,5);});
