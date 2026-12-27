const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {EventEmitter} = require('node:events');
const {validate,Job} = require('../plugin/engine');
const url = 'https://www.youtube.com/watch?v=abcdefghijk&list=ignored';
function fixture(t) { const folder = fs.mkdtempSync(path.join(os.tmpdir(),'resolve-test-')); t.after(()=>fs.rmSync(folder,{recursive:true,force:true})); return {url,folder,quality:'1080'}; }
test('canonicalizes a video link and removes playlist parameters', t => { const input=fixture(t); assert.equal(validate(input).url,'https://www.youtube.com/watch?v=abcdefghijk'); });
test('rejects non-YouTube URLs, credentials, non-HTTPS and malformed IDs', t => {
 const input=fixture(t);
 for (const link of ['http://youtu.be/abcdefghijk','https://youtube.com.evil.test/watch?v=abcdefghijk','https://x@youtube.com/watch?v=abcdefghijk','https://youtube.com/playlist?list=x','https://youtu.be/$(touch)']) assert.throws(()=>validate({...input,url:link}));
});
function fakeSpawn(calls, fail=false) { return (command,args,options) => {
 calls.push({command,args,options}); const child=new EventEmitter(); child.stdout=new EventEmitter(); child.stderr=new EventEmitter(); child.kill=()=>{setImmediate(()=>child.emit('close',null));return true;};
 setImmediate(()=>{ if(fail) { child.stderr.emit('data',Buffer.from('network failure')); child.emit('close',1); return; }
 if(command==='python') { const template=args[args.indexOf('-o')+1]; fs.writeFileSync(template.replace('%(ext)s','mkv'),'media'); fs.writeFileSync(template.replace('%(ext)s','info.json'), JSON.stringify({title:'Árvíztűrő videó'})); }
 else fs.writeFileSync(args.at(-1),'converted'); child.emit('close',0); }); return child;
}; }
test('successful download converts, preserves source URL as an argument and cleans temporary files', async t => {
 const input=fixture(t),calls=[]; const job=new Job({python:'python',ffmpeg:'ffmpeg',node:'node'},()=>{},fakeSpawn(calls));
 const result=await job.start(input); assert.equal(fs.readFileSync(result,'utf8'),'converted'); assert.deepEqual(fs.readdirSync(input.folder),[path.basename(result)]);
 assert.equal(calls[0].options.shell,false); assert.equal(calls[0].args.at(-2),'--'); assert.ok(calls[1].args.includes('libx264')); assert.equal(path.basename(result),'Árvíztűrő videó.mp4');
});
test('audio produces WAV and uses PCM at 48 kHz', async t => { const input=fixture(t),calls=[]; const job=new Job({python:'python',ffmpeg:'ffmpeg',node:'node'},()=>{},fakeSpawn(calls)); const result=await job.start({...input,quality:'audio'}); assert.ok(result.endsWith('.wav')); assert.ok(calls[1].args.includes('pcm_s16le')); assert.ok(calls[1].args.includes('48000')); });
test('failed download reports error and removes only its temporary directory', async t => { const input=fixture(t); fs.writeFileSync(path.join(input.folder,'keep.mp4'),'existing'); const job=new Job({python:'python'},()=>{},fakeSpawn([],true)); await assert.rejects(job.start(input),/network failure/); assert.deepEqual(fs.readdirSync(input.folder),['keep.mp4']); });
test('cancellation prevents conversion and removes partial files', async t => {
 const input=fixture(t); let child;
 const job=new Job({python:'python'},()=>{},()=>{child=new EventEmitter();child.stdout=new EventEmitter();child.stderr=new EventEmitter();child.kill=()=>{setImmediate(()=>child.emit('close',null));};return child;});
 const promise=job.start(input); job.cancel(); await assert.rejects(promise,/Megszakítva/); assert.deepEqual(fs.readdirSync(input.folder),[]);
});

const {safeTitle,saveUnique} = require('../plugin/engine');
test('titles keep accents and remove unsafe Windows characters and traversal', () => {
 assert.equal(safeTitle('../Árvíztűrő: videó? / teszt.', 'fallback'),'Árvíztűrő videó teszt');
 assert.equal(safeTitle('CON.txt','fallback'),'_CON.txt');
 assert.equal(safeTitle('...','fallback'),'fallback');
 assert.ok(Buffer.byteLength(safeTitle('ő'.repeat(200),'fallback'))<=150);
});
test('duplicate titles never overwrite existing media', t => {
 const input=fixture(t); const source=path.join(input.folder,'source'); fs.writeFileSync(source,'new');
 fs.writeFileSync(path.join(input.folder,'Videó.mp4'),'keep');
 assert.equal(path.basename(saveUnique(source,input.folder,'Videó','mp4')),'Videó (2).mp4');
 assert.equal(fs.readFileSync(path.join(input.folder,'Videó.mp4'),'utf8'),'keep');
});
