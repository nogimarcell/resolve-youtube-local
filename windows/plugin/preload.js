const {contextBridge, ipcRenderer} = require('electron');
contextBridge.exposeInMainWorld('localVideo', {
  status: () => ipcRenderer.invoke('status'),
  folder: () => ipcRenderer.invoke('folder'),
  download: input => ipcRenderer.invoke('download', input),
  cancel: () => ipcRenderer.invoke('cancel'),
  reveal: () => ipcRenderer.invoke('reveal'),
  import: () => ipcRenderer.invoke('import'),
  onLog: callback => ipcRenderer.on('log', (_event, text) => callback(text))
});
