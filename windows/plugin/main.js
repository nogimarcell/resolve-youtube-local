'use strict';
const {app, BrowserWindow, ipcMain, dialog, shell} = require('electron');
const fs = require('fs');
const path = require('path');
const {pathToFileURL} = require('url');
const {Job} = require('./engine');
let win, active, completed, bridge, resolve;
const index = pathToFileURL(path.join(__dirname, 'index.html')).href;
function config() {
  const c = JSON.parse(fs.readFileSync(path.join(__dirname,'tools.json'),'utf8'));
  for (const key of ['python','ffmpeg','node']) fs.accessSync(c[key],fs.constants.X_OK);
  return c;
}
function lastOutputFile() { const folder = path.join(app.getPath('appData'), 'Resolve YouTube Local'); fs.mkdirSync(folder, {recursive:true}); return path.join(folder, 'last-output.json'); }
function connect() {
  if (!resolve) {
    bridge = require('./WorkflowIntegration.node');
    if (!bridge.Initialize('com.local.resolve.youtube')) throw new Error('A Resolve-kapcsolat nem sikerült. A Workspace menüből indítsd a panelt.');
    bridge.SetAPITimeout(15);
    resolve = bridge.GetResolve();
  }
  return resolve;
}
function handle(name, fn) { ipcMain.handle(name, async (event, ...args) => {
  if (event.sender !== win.webContents || event.senderFrame.url !== index) throw new Error('Nem engedélyezett kérés.');
  try { return {ok:true, value:await fn(...args)}; } catch(e) { return {ok:false,error:e.message}; }
}); }
app.whenReady().then(() => {
  handle('status', () => {
    config();
    try { const last = JSON.parse(fs.readFileSync(lastOutputFile(), 'utf8')); if (typeof last === 'string' && fs.existsSync(last)) completed = last; } catch {}
    return {message:'A letöltőeszközök készen állnak.',file:completed || null};
  });
  handle('folder', async () => { const r = await dialog.showOpenDialog(win,{properties:['openDirectory','createDirectory']}); return r.canceled ? null : r.filePaths[0]; });
  handle('download', async input => {
    if (active) throw new Error('Már folyamatban van egy letöltés.');
    completed = null;
    active = new Job(config(), text => { if (!win.isDestroyed()) win.webContents.send('log', text); });
    try { completed = await active.start(input);
      try { fs.writeFileSync(lastOutputFile(), JSON.stringify(completed)); } catch {}
      return completed; } finally { active = null; }
  });
  handle('cancel', () => { active?.cancel(); });
  handle('reveal', () => { if (completed) shell.showItemInFolder(completed); });
  handle('import', () => {
    if (!completed || !fs.existsSync(completed)) throw new Error('Előbb tölts le egy videót.');
    const r = connect();
    const project = r.GetProjectManager().GetCurrentProject();
    if (!project) throw new Error('Nyiss meg egy projektet a Resolve-ban.');
    const imported = project.GetMediaPool().ImportMedia([completed]);
    if (!imported || Object.keys(imported).length === 0) throw new Error('Az import nem sikerült. A fájl megmaradt a célmappában.');
    return 'Importálva az aktuális projekt kijelölt médiamappájába.';
  });
  win = new BrowserWindow({width:700,height:780,minWidth:540,minHeight:650,backgroundColor:'#202020',
    webPreferences:{preload:path.join(__dirname,'preload.js'),contextIsolation:true,sandbox:true,nodeIntegration:false}});
  win.webContents.setWindowOpenHandler(() => ({action:'deny'}));
  win.webContents.on('will-navigate', event => event.preventDefault());
  win.on('close', event => {
    if (active) { event.preventDefault(); dialog.showMessageBoxSync(win,{message:'A bezárás előtt szakítsd meg a letöltést, és várd meg, amíg leáll.'}); }
  });
  win.loadFile(path.join(__dirname,'index.html'));
});
app.on('window-all-closed', () => app.quit());
app.on('before-quit', event => { if (active) { event.preventDefault(); active.cancel(); } else { try { bridge?.CleanUp(); } catch {} } });
