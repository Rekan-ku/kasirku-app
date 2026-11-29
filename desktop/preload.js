'use strict';
const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('KasirDesktop',{
  isDesktop:true,
  platform:process.platform,
  info:()=>ipcRenderer.invoke('kasir:info'),
  printers:()=>ipcRenderer.invoke('kasir:printers'),
  rawPrint:(name,bytes)=>ipcRenderer.invoke('kasir:raw-print',String(name),bytes),
  saveBackup:(name,text)=>ipcRenderer.invoke('kasir:save-backup',String(name),String(text)),
  openBackupDir:()=>ipcRenderer.invoke('kasir:open-backup-dir'),
  onDevices:cb=>{ipcRenderer.on('kasir:devices',(_e,p)=>cb(p));},
  chooseDevice:(kind,id)=>ipcRenderer.send('kasir:device-choose',{kind,id:String(id||'')})
});
