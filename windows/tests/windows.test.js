const {test} = require('node:test');
const assert = require('node:assert/strict');
const {EventEmitter} = require('node:events');
const {killWindowsTree} = require('../plugin/engine');
test('Windows cancellation terminates the full PID tree without a shell', async () => {
  let seen;
  await killWindowsTree({pid:12345}, (command,args,options) => {
    seen={command,args,options}; const child=new EventEmitter();
    setImmediate(()=>child.emit('close',0)); return child;
  });
  assert.ok(seen.command.endsWith('taskkill.exe'));
  assert.deepEqual(seen.args,['/PID','12345','/T','/F']);
  assert.deepEqual(seen.options,{shell:false,windowsHide:true});
});
test('Windows cancellation reports inability to launch taskkill', async () => {
  await assert.rejects(killWindowsTree({pid:12345},()=>{const child=new EventEmitter();setImmediate(()=>child.emit('error',new Error('not found')));return child;}),/not found/);
});
test('Windows cancellation tolerates a process which already exited', async () => {
  await killWindowsTree({pid:12345},()=>{const child=new EventEmitter();setImmediate(()=>child.emit('close',128));return child;});
});
