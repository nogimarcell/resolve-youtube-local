const test=require('node:test'), assert=require('node:assert/strict'), os=require('node:os');
const {validate}=require('../plugin/engine');
const check=url=>validate({url,quality:'1080',folder:os.tmpdir()});
for(const [url,id] of [
 ['https://www.facebook.com/watch/?v=12345&ref=sharing','12345'],['https://m.facebook.com/reel/789','789'],['https://facebook.com/creator/videos/345/','345'],
 ['https://instagram.com/reel/aB_-1/?igsh=xyz','aB_-1'],['https://instagram.com/p/Ab_cd','Ab_cd'],['https://www.tiktok.com/@test/video/123','123'],['https://vm.tiktok.com/Ab12/','Ab12'],
 ['https://twitter.com/test/status/246/video/1','246'],['https://vimeo.com/654','654']
]) test(url,()=>{assert.equal(check(url).id,id);assert.doesNotMatch(check(url).url,/igsh|ref=/);});
test('rejects unsupported links and profiles',()=>{for(const u of ['https://instagram.com/user','https://instagram.com.attacker.test/reel/abc','https://facebook.com/share/r/abc','https://vimeo.com/channels','https://x.com/test/status/no']) assert.throws(()=>check(u));});
