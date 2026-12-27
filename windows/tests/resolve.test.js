const {test} = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
test('initializes the Resolve bridge before setting API timeout, then reuses connection', () => {
  const calls=[]; const resolve={};
  const bridge={Initialize:id=>{calls.push(['initialize',id]);return true;},SetAPITimeout:n=>calls.push(['timeout',n]),GetResolve:()=>{calls.push(['resolve']);return resolve;}};
  const folder=path.join(__dirname,'../plugin');
  const context={__dirname:folder,require:name=> {
    if(name==='electron') return {app:{whenReady:()=>({then:()=>{}}),on:()=>{}}};
    if(name==='./WorkflowIntegration.node') return bridge;
    if(name==='./engine') return require('../plugin/engine');
    return require(name);
  }};
  vm.createContext(context); vm.runInContext(fs.readFileSync(path.join(folder,'main.js'),'utf8'),context);
  assert.equal(context.connect(),resolve); assert.equal(context.connect(),resolve);
  assert.deepEqual(calls,[['initialize','com.local.resolve.youtube'],['timeout',15],['resolve']]);
});
