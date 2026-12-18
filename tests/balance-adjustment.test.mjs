import test from 'node:test';
import assert from 'node:assert/strict';
import {balanceAdjustment,balanceAdjustmentKey} from '../js/core/balance-adjustment.js';
const base={id:'request',targetUid:'player',coins:'100',gems:'-2',reason:' compensation '};
test('financial adjustments normalize only valid integers without rounding',()=>{assert.deepEqual(balanceAdjustment(base),{id:'request',targetUid:'player',coins:100,gems:-2,reason:'compensation'});for(const value of ['',null,undefined,true,NaN,Infinity,'1.5','1000001'])assert.throws(()=>balanceAdjustment({...base,coins:value}));assert.throws(()=>balanceAdjustment({...base,coins:0,gems:0}));});
test('balance commands require identity, target and bounded reason',()=>{for(const patch of [{id:''},{targetUid:''},{reason:'a'},{reason:'a'.repeat(161)}])assert.throws(()=>balanceAdjustment({...base,...patch}));});
test('pending balances are isolated per acting owner and never use the legacy global key',()=>{assert.notEqual(balanceAdjustmentKey('owner-a'),balanceAdjustmentKey('owner-b'));assert.notEqual(balanceAdjustmentKey('owner-a'),'arab-kingdom-admin-adjust-v1');assert.throws(()=>balanceAdjustmentKey(null),/ACCOUNT_CHANGED/);});
