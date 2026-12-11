import test from 'node:test';
import assert from 'node:assert/strict';
import { chatMessage } from '../js/core/chat-policy.js';
test('chat trims text and rejects empty, huge, and rapid messages', () => {
  assert.deepEqual(chatMessage(' مرحبا ', 5000), { text: 'مرحبا' });
  assert.equal(chatMessage(' ', 5000).error, 'length');
  assert.equal(chatMessage('a'.repeat(241), 5000).error, 'length');
  assert.equal(chatMessage('hello', 5000, 4500).error, 'rate');
  assert.equal(chatMessage('hello', 3000, 5000).error, 'rate');
  assert.equal(chatMessage('hello', 7000, 5000).text, 'hello');
});
