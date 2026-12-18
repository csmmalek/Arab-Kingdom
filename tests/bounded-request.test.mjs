import test from 'node:test';
import assert from 'node:assert/strict';
import {boundedRequest} from '../js/supabase/request.js';
test('hung cloud request has a bounded wait and aborts transport, without terminal SQL rejection',async()=>{let signal;const task={abortSignal:s=>{signal=s;return new Promise(()=>{});}};await assert.rejects(boundedRequest(task,5),e=>e.code==='CLOUD_TIMEOUT');assert.equal(signal.aborted,true);});
test('successful or failed requests retain their exact result and clear timeout',async()=>{const response={data:{duplicate:true}};assert.equal(await boundedRequest(Promise.resolve(response),20),response);const failure=Error('network');await assert.rejects(boundedRequest(Promise.reject(failure)),e=>e===failure);});
