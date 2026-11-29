const {contextBridge,ipcRenderer} = require('electron');
contextBridge.exposeInMainWorld('tee',{
  connect:(address,password,code,nickname,guests)=>ipcRenderer.invoke('connect',{address,password,code,nickname,guests}),
  version:()=>ipcRenderer.invoke('version'),
  checkUpdate:()=>ipcRenderer.invoke('check-update'),
  downloadUpdate:()=>ipcRenderer.invoke('download-update'),
  openCode:()=>ipcRenderer.invoke('code'),
  disconnect:()=>ipcRenderer.invoke('disconnect'),
  copyDiagnostic:()=>ipcRenderer.invoke('copy-diagnostic'),
  onStatus:callback=>ipcRenderer.on('status',(_event,value)=>callback(value)),
});
