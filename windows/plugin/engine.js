'use strict';
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
function sourceLink(raw) {
  const bad = () => { throw new Error('Egy nyilvános videó közvetlen HTTPS-linkjét add meg (ne profil vagy gyűjtemény legyen).'); };
  let u;
  try { u = new URL(raw); } catch { return bad(); }
  if (u.protocol !== 'https:' || u.username || u.password || u.port) return bad();
  const host = u.hostname.replace(/^www\./,'');
  const p = u.pathname.replace(/\/$/,'');
  let id, base;
  if (['youtube.com','m.youtube.com','music.youtube.com','youtu.be'].includes(host)) {
    id = host === 'youtu.be' ? p.slice(1) : p === '/watch' ? u.searchParams.get('v') : /^\/(?:shorts|embed|live)\/([\w-]+)$/.exec(p)?.[1];
    if (!/^[\w-]{11}$/.test(id || '')) return bad();
    base = 'https://www.youtube.com/watch?v=' + id;
  } else if (['facebook.com','m.facebook.com'].includes(host)) {
    if (/^\/share\//.test(p)) throw new Error('Nyisd meg a Facebook-megosztást a böngészőben, majd a videó közvetlen Reel- vagy Watch-linkjét másold ide.');
    if (p === '/watch' || p === '/video.php') {
      id = u.searchParams.get('v');
      if (!/^\d+$/.test(id || '')) return bad();
      base = 'https://www.facebook.com/watch/?v=' + id;
    } else {
      id = /^\/(?:reel|[\w.-]+\/videos)\/(\d+)$/.exec(p)?.[1];
      if (!id) return bad();
      base = 'https://www.facebook.com' + p;
    }
  } else if (host === 'instagram.com') {
    id = /^\/(?:p|reels?|tv)\/([\w-]+)$/.exec(p)?.[1];
    if (!id) return bad();
    base = 'https://www.instagram.com' + p + '/';
  } else if (host === 'tiktok.com') {
    id = /^\/@[\w.-]+\/video\/(\d+)$/.exec(p)?.[1] || /^\/t\/(\w+)$/.exec(p)?.[1];
    if (!id) return bad();
    base = 'https://www.tiktok.com' + p;
  } else if (['vm.tiktok.com','vt.tiktok.com'].includes(host)) {
    id = /^\/(\w+)$/.exec(p)?.[1];
    if (!id) return bad();
    base = 'https://' + host + p + '/';
  } else if (['x.com','twitter.com'].includes(host)) {
    id = /^\/(?:[\w]+|i\/web)\/status\/(\d+)(?:\/video\/\d+)?$/.exec(p)?.[1];
    if (!id) return bad();
    base = 'https://x.com' + p;
  } else if (host === 'vimeo.com') {
    id = /^\/(\d+)$/.exec(p)?.[1];
    if (!id) return bad();
    base = 'https://vimeo.com' + p;
  } else return bad();
  return {url:base,id};
}
function validate(input) {
  const {url,id} = sourceLink(input.url);
  if (!['720','1080','2160','audio'].includes(input.quality)) throw new Error('Érvénytelen minőség.');
  if (typeof input.folder !== 'string' || !path.isAbsolute(input.folder) || !fs.statSync(input.folder).isDirectory())
    throw new Error('Válassz létező célmappát.');
  fs.accessSync(input.folder, fs.constants.W_OK);
  return {url, id, quality: input.quality, folder: fs.realpathSync(input.folder)};
}
function killWindowsTree(child, spawnFn = spawn) {
  if (!child.pid) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const killer = spawnFn(path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'taskkill.exe'),
      ['/PID', String(child.pid), '/T', '/F'], {shell:false, windowsHide:true});
    killer.once('error', reject);
    killer.once('close', code => code === 0 || code === 128 ? resolve() : reject(new Error('A folyamatfa leállítása nem sikerült: ' + code)));
  });
}

function safeTitle(title, fallback) {
  let name = typeof title === 'string' ? title.normalize('NFC') : '';
  name = name.replace(/[<>:"/\\|?*\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim().replace(/^[. ]+|[. ]+$/g, '');
  let shortened = '';
  for (const char of name) { if (Buffer.byteLength(shortened + char, 'utf8') > 150) break; shortened += char; }
  name = shortened.replace(/[. ]+$/g, '') || fallback;
  if (/^(con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³])(?:\.|$)/i.test(name)) name = '_' + name;
  return name;
}
function saveUnique(source, folder, title, ext) {
  for (let n = 1; n < 10000; n++) {
    const output = path.join(folder, `${title}${n === 1 ? '' : ` (${n})`}.${ext}`);
    try { fs.copyFileSync(source, output, fs.constants.COPYFILE_EXCL); return output; }
    catch (error) { if (error.code !== 'EEXIST') throw error; }
  }
  throw new Error('Túl sok azonos nevű fájl található a célmappában.');
}

class Job {
  constructor(config, send, spawnFn = spawn) { this.config = config; this.send = send; this.spawnFn = spawnFn; this.child = null; this.cancelled = false; }
  cancel() {
    this.cancelled = true;
    if (this.child) {
      const child = this.child;
      if (process.platform === 'win32') {
        this.stopping = killWindowsTree(child).catch(error => { this.send(error.message); child.kill(); });
        return;
      }
      const kill = signal => { try { if (child.pid && process.platform !== 'win32') process.kill(-child.pid, signal); else child.kill(signal); } catch (e) { if (e.code !== 'ESRCH') this.send(e.message); } };
      kill('SIGTERM'); this.timer = setTimeout(() => kill('SIGKILL'), 3000);
    }
  }
  runProcess(command, args) {
    if (this.cancelled) return Promise.reject(new Error('Megszakítva.'));
    return new Promise((resolve, reject) => {
      let tail = '';
      const child = this.spawnFn(command, args, {shell: false, windowsHide:true, detached: process.platform !== 'win32', env: {...process.env, PYTHONUNBUFFERED:'1'}});
      this.child = child;
      const receive = chunk => { const text = chunk.toString(); tail = (tail + text).slice(-5000); this.send(text); };
      child.stdout.on('data', receive); child.stderr.on('data', receive);
      child.on('error', reject);
      child.on('close', async code => { await this.stopping; clearTimeout(this.timer); this.child = null;
        if (this.cancelled) reject(new Error('Megszakítva.'));
        else if (code !== 0) reject(new Error(`A feldolgozás sikertelen (${code}).\n${tail}`));
        else resolve();
      });
    });
  }
  async start(input) {
    const request = validate(input);
    const temp = fs.mkdtempSync(path.join(request.folder, '.resolve-youtube-'));
    try {
      const audio = request.quality === 'audio';
      const format = audio ? 'ba/b' : `bv[height<=${request.quality}]+ba/b[height<=${request.quality}]/bv+ba/b/bv`;
      const c = this.config;
      await this.runProcess(c.python, ['-m','yt_dlp','--ignore-config','--no-playlist','--playlist-items','1','--no-overwrites',
        '--write-info-json','--no-colors','--newline','--progress','--socket-timeout','30','--retries','3',
        '--js-runtimes',`node:${c.node}`,'--ffmpeg-location', c.ffmpeg,
        '--merge-output-format','mkv','-f',format,'-o',path.join(temp,'source.%(ext)s'),'--',request.url]);
      const sources = fs.readdirSync(temp).filter(n => /^source\.[a-z0-9]+$/.test(n) && !n.endsWith('.part'));
      if (sources.length !== 1) throw new Error('Nem található egyértelmű letöltött médiafájl.');
      this.send('\nÁtalakítás Resolve-kompatibilis formátumra…\n');
      const ext = audio ? 'wav' : 'mp4';
      const converted = path.join(temp, 'converted.' + ext);
      const args = ['-nostdin','-hide_banner','-n','-i',path.join(temp,sources[0])];
      if (audio) args.push('-map','0:a:0','-vn','-c:a','pcm_s16le','-ar','48000');
      else args.push('-map','0:v:0','-map','0:a:0?','-c:v','libx264','-preset','fast','-crf','18','-pix_fmt','yuv420p',
        '-vf',`scale=w=-2:h='trunc(min(ih,${request.quality})/2)*2'`,'-c:a','aac','-b:a','192k','-movflags','+faststart');
      await this.runProcess(c.ffmpeg, [...args, converted]);
      if (this.cancelled) throw new Error('Megszakítva.');
      let title;
      try { title = JSON.parse(fs.readFileSync(path.join(temp, 'source.info.json'), 'utf8')).title; } catch {}
      return saveUnique(converted, request.folder, safeTitle(title, request.id), ext);
    } finally { fs.rmSync(temp, {recursive:true, force:true, maxRetries:10, retryDelay:200}); }
  }
}
module.exports = {safeTitle, saveUnique, validate, Job, killWindowsTree};
