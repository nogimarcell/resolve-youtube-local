'use strict';
const $ = id => document.getElementById(id);
const api = window.localVideo;
let folder = null, ready = false, downloading = false, stopping = false;
function status(message, error = false) {
  $('status').textContent = message;
  $('status').classList.toggle('error', error);
  document.body.dataset.state = error ? 'error' : downloading ? 'busy' : $('result').hidden ? 'idle' : 'done';
  if (error) $('details').open = true;
}
function result(file) {
  $('result').hidden = !file;
  $('filename').textContent = file ? file.split(/[\\/]/).pop() : '';
  $('filepath').textContent = file || '';
  $('import').disabled = $('reveal').disabled = !file;
}
function busy(value) {
  downloading = value;
  for (const id of ['url','quality','folder','start']) $(id).disabled = value || !ready;
  $('cancel').disabled = !value;
  if (!value && document.body.dataset.state === 'busy') document.body.dataset.state = $('result').hidden ? 'idle' : 'done';
}
async function call(action) { const response = await action(); if (!response.ok) throw new Error(response.error); return response.value; }
api.onLog(text => {
  $('log').textContent = ($('log').textContent + text).slice(-20000);
  $('log').scrollTop = $('log').scrollHeight;
  if (!stopping && text.includes('Átalakítás Resolve-kompatibilis')) status('Átalakítás folyamatban…');
});
$('quality').onchange = () => { $('format-hint').textContent = $('quality').value === 'audio' ? 'WAV · PCM / 48 kHz' : 'MP4 · H.264 / AAC'; };
$('folder').onclick = async () => {
  try { const choice = await call(api.folder); if (choice) { folder = choice; $('destination').textContent = choice; } }
  catch(e) { status(e.message,true); }
};
$('form').onsubmit = async event => {
  event.preventDefault();
  if (!folder) { status('Válassz egy célmappát.',true); return; }
  stopping = false; busy(true); result(null); $('log').textContent = ''; $('details').open = false; status('Letöltés folyamatban…');
  try {
    const file = await call(() => api.download({url:$('url').value.trim(),quality:$('quality').value,folder}));
    result(file); busy(false); status('A fájl elkészült. Importálható.');
  } catch(e) { status(e.message,true); }
  finally { busy(false); }
};
$('cancel').onclick = async () => {
  stopping = true; $('cancel').disabled = true; status('Megszakítás folyamatban…');
  try { await call(api.cancel); } catch(e) { status(e.message,true); }
};
$('import').onclick = async () => {
  $('import').disabled = true;
  try { status('Importálás folyamatban…'); status(await call(api.import)); }
  catch(e) { status(e.message,true); }
  finally { $('import').disabled = false; }
};
$('reveal').onclick = async () => { try { await call(api.reveal); } catch(e) { status(e.message,true); } };
busy(false);
call(api.status).then(value => {
  ready = true; busy(false); result(value.file);
  status(value.file ? 'Legutóbbi letöltés · importálható' : 'Készen áll a letöltésre.');
}).catch(e => status('Futtasd újra a Telepites.command telepítőt. ' + e.message,true));
