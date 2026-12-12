import test from 'node:test';
import assert from 'node:assert/strict';
import {createInputBuffer} from '../js/core/input-buffer.js';
import {handleFirestoreError,friendlyFirebaseError} from '../js/firebase/errors.js';
const cells=()=>Array.from({length:64},(_,i)=>({piece:{id:i+1}}));
test('next gesture follows piece IDs after fall, not stale cell coordinates',()=>{
 const b=createInputBuffer(),c=cells();b.queue(1,2);[c[0].piece,c[8].piece]=[c[8].piece,c[0].piece];[c[1].piece,c[9].piece]=[c[9].piece,c[1].piece];
 assert.deepEqual(b.take(c),[8,9]);assert.equal(b.pending,false);
});
test('destroyed, separated or ordinary double-tapped pieces cannot generate unintended moves',()=>{
 const b=createInputBuffer(),c=cells();b.queue(1,2);c[0].piece=null;assert.equal(b.take(c),null);
 b.queue(3,44);assert.equal(b.take(c),null);b.queue(3,3);assert.equal(b.take(c),null);c[2].piece.special='tnt';b.queue(3,3);assert.deepEqual(b.take(c),[2,2]);
});
test('buffer holds one latest gesture and can be cleared on exit',()=>{
 const b=createInputBuffer();assert.equal(b.queue(undefined,1),false);b.queue(1,2);b.queue(3,4);assert.deepEqual(b.take(cells()),[2,3]);b.queue(1,2);b.clear();assert.equal(b.take(cells()),null);
});
test('Firestore UI errors never expose player auth JSON, email or internal paths',()=>{
 let caught;try{handleFirestoreError(new Error('Missing or insufficient permissions'),'list','clans',{currentUser:{email:'private@example.test',uid:'privateUid'}});}catch(error){caught=error;}
 assert.equal(caught.code,'firestore/permission-denied');assert.doesNotMatch(caught.message,/private|authInfo|clans|email/);assert.equal(friendlyFirebaseError(caught,'ar'),'لا تملك صلاحية تنفيذ هذه العملية');
});
