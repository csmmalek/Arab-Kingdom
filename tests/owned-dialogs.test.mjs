import test from 'node:test';
import assert from 'node:assert/strict';
import {createOwnedDialogs} from '../js/core/owned-dialogs.js';
function fixture(){let owner='a',callback,disconnected=false;const events=new EventTarget(),items=[];class Observer{constructor(cb){callback=cb;}observe(){}disconnect(){disconnected=true;}}
 const open=createOwnedDialogs({owner,getOwner:()=>owner,events,Observer,host:{},open:()=>{const item={root:{isConnected:true},closes:0,close(){this.closes++;this.root.isConnected=false;}};items.push(item);return item;}});
 return {open,items,switch(value){owner=value;events.dispatchEvent(new Event('supabase:auth'));},mutate(){callback();},disconnected:()=>disconnected};}
test('account change closes root and every confirmation and permanently invalidates scope',()=>{const f=fixture();f.open();f.open();f.switch('b');assert.ok(f.items.every(d=>!d.root.isConnected&&d.closes===1));assert.ok(f.disconnected());assert.throws(()=>f.open(),/ACCOUNT_CHANGED/);f.switch('a');assert.throws(()=>f.open(),/ACCOUNT_CHANGED/);});
test('same-account token refresh preserves dialogs and drafts',()=>{const f=fixture();f.open();f.switch('a');assert.equal(f.items[0].closes,0);assert.equal(f.disconnected(),false);});
test('removing parent disposes child confirmations and listeners',()=>{const f=fixture();const root=f.open();f.open();root.root.isConnected=false;f.mutate();assert.equal(f.items[1].closes,1);assert.ok(f.disconnected());f.switch('b');assert.equal(f.items[1].closes,1);});
test('closed child is pruned without closing the root',()=>{const f=fixture();f.open();const child=f.open();child.close();f.mutate();assert.ok(f.items[0].root.isConnected);f.switch(null);assert.equal(child.closes,1);});
