const {contextBridge,ipcRenderer} = require('electron');
contextBridge.exposeInMainWorld('tee',{
  connect:(address,password,code,nickname,guests,follow,language)=>ipcRenderer.invoke('connect',{address,password,code,nickname,guests,follow,language}),
  chooseDdnetLog:()=>ipcRenderer.invoke('choose-ddnet-log'),
  sizeForFollowMode:enabled=>ipcRenderer.invoke('size-for-follow-mode',enabled),
  checkConnection:(address,code,nickname,follow)=>ipcRenderer.invoke('check-connection',{address,code,nickname,follow}),
  version:()=>ipcRenderer.invoke('version'),
  checkUpdate:()=>ipcRenderer.invoke('check-update'),
  downloadUpdate:()=>ipcRenderer.invoke('download-update'),
  openCode:()=>ipcRenderer.invoke('code'),
  disconnect:()=>ipcRenderer.invoke('disconnect'),
  copyDiagnostic:()=>ipcRenderer.invoke('copy-diagnostic'),
  onStatus:callback=>ipcRenderer.on('status',(_event,value)=>callback(value)),
});
