'use strict';
const {app,BrowserWindow,Menu,protocol,session,ipcMain,shell,dialog,net}=require('electron');
const path=require('path');
const fs=require('fs');
const {pathToFileURL}=require('url');
const {rawPrint}=require('./lib/rawprint');
const {saveBackup}=require('./lib/backupdir');

const HOST='kasirku';
const ORIGIN='app://'+HOST;
const APP_DIR=path.join(__dirname,'app');
const TEST=!!process.env.KASIRKU_TEST;
if(process.env.KASIRKU_USER_DATA)app.setPath('userData',process.env.KASIRKU_USER_DATA);

app.commandLine.appendSwitch('enable-web-bluetooth');
protocol.registerSchemesAsPrivileged([{scheme:'app',privileges:{standard:true,secure:true,supportFetchAPI:true,corsEnabled:true,stream:true}}]);

if(!TEST&&!app.requestSingleInstanceLock()){app.quit();}

let win=null;
const stateFile=()=>path.join(app.getPath('userData'),'window-state.json');
function loadState(){try{const s=JSON.parse(fs.readFileSync(stateFile(),'utf8'));if(s&&s.width>400&&s.height>300)return s;}catch(e){}return {width:1366,height:820};}
function saveState(){
  if(!win||win.isDestroyed())return;
  try{const b=win.getNormalBounds();fs.writeFileSync(stateFile(),JSON.stringify({x:b.x,y:b.y,width:b.width,height:b.height,max:win.isMaximized()}));}catch(e){}
}

const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2','.woff':'font/woff','.ico':'image/x-icon'};
const CSP="default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' blob: data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'";
function serve(request){
  const u=new URL(request.url);
  let p=decodeURIComponent(u.pathname);if(p==='/'||p==='')p='/index.html';
  const file=path.normalize(path.join(APP_DIR,p));
  if(file.indexOf(APP_DIR+path.sep)!==0||!fs.existsSync(file)||!fs.statSync(file).isFile())return new Response('Tidak ditemukan',{status:404});
  const body=fs.readFileSync(file);
  return new Response(body,{status:200,headers:{'Content-Type':MIME[path.extname(file).toLowerCase()]||'application/octet-stream','Content-Security-Policy':CSP,'Cache-Control':'no-cache'}});
}

/* ---- pemilih port serial / USB: daftar dikirim ke aplikasi, pilihan dikembalikan lewat IPC ---- */
const picks={serial:null,usb:null,bt:null};
function startPick(kind,wc,list,cb){
  if(picks[kind])picks[kind].cb('');
  const rec={cb:id=>{if(rec.done)return;rec.done=true;clearTimeout(rec.timer);picks[kind]=null;try{cb(id);}catch(e){}},list:list.slice(),done:false};
  rec.timer=setTimeout(()=>rec.cb(''),180000);
  picks[kind]=rec;
  wc.send('kasir:devices',{kind,list:rec.list});
}
function wireDevices(ses){
  ses.setPermissionCheckHandler((wc,perm,origin)=>{
    if(!origin||origin.indexOf(ORIGIN)!==0)return false;
    return ['serial','usb','bluetooth','clipboard-sanitized-write','fullscreen','media'].indexOf(perm)>=0;
  });
  ses.setPermissionRequestHandler((wc,perm,cb,det)=>{
    const o=det&&det.requestingUrl||'';cb(o.indexOf(ORIGIN)===0&&['clipboard-sanitized-write','fullscreen','media'].indexOf(perm)>=0);
  });
  ses.setDevicePermissionHandler(d=>!!d.origin&&d.origin.indexOf(ORIGIN)===0&&(d.deviceType==='serial'||d.deviceType==='usb'||d.deviceType==='bluetooth'));
  ses.on('select-serial-port',(ev,list,wc,cb)=>{ev.preventDefault();startPick('serial',wc,list,cb);});
  ses.on('serial-port-added',(ev,port,wc)=>{const r=picks.serial;if(r){r.list.push(port);(wc||win.webContents).send('kasir:devices',{kind:'serial',list:r.list});}});
  ses.on('serial-port-removed',(ev,port,wc)=>{const r=picks.serial;if(r){r.list=r.list.filter(x=>x.portId!==port.portId);(wc||win.webContents).send('kasir:devices',{kind:'serial',list:r.list});}});
  ses.on('select-usb-device',(ev,details,cb)=>{ev.preventDefault();startPick('usb',win.webContents,details.deviceList,cb);});
  ses.on('usb-device-added',(ev,dev)=>{const r=picks.usb;if(r){r.list.push(dev);win.webContents.send('kasir:devices',{kind:'usb',list:r.list});}});
  ses.on('usb-device-removed',(ev,dev)=>{const r=picks.usb;if(r){r.list=r.list.filter(x=>x.deviceId!==dev.deviceId);win.webContents.send('kasir:devices',{kind:'usb',list:r.list});}});
}
ipcMain.on('kasir:device-choose',(e,m)=>{
  if(!m||(m.kind!=='serial'&&m.kind!=='usb'&&m.kind!=='bt'))return;
  const r=picks[m.kind];if(r)r.cb(String(m.id||''));
});

/* ---- IPC ---- */
function trusted(e){try{const u=new URL(e.senderFrame.url);return u.protocol==='app:'&&u.host===HOST;}catch(x){return false;}}
const guard=fn=>async(e,...a)=>{if(!trusted(e))throw new Error('Tidak diizinkan');return fn(e,...a);};
ipcMain.handle('kasir:info',guard(async()=>({version:app.getVersion(),platform:process.platform,userData:app.getPath('userData'),backupDir:path.join(app.getPath('documents'),'Kasirku')})));
ipcMain.handle('kasir:printers',guard(async e=>{
  const list=await e.sender.getPrintersAsync();
  return list.map(p=>({name:p.name,displayName:p.displayName||p.name,isDefault:!!p.isDefault,status:p.status}));
}));
ipcMain.handle('kasir:raw-print',guard(async(e,name,bytes)=>{
  if(!(bytes instanceof Uint8Array))throw new Error('Data cetak tidak valid');
  return rawPrint(name,bytes,{dir:app.getPath('temp')});
}));
ipcMain.handle('kasir:save-backup',guard(async(e,name,text)=>saveBackup(app.getPath('documents'),name,text)));
ipcMain.handle('kasir:open-backup-dir',guard(async()=>{
  const dir=path.join(app.getPath('documents'),'Kasirku');fs.mkdirSync(dir,{recursive:true});
  const r=await shell.openPath(dir);return {ok:!r,error:r};
}));

function buildMenu(){
  const isMac=process.platform==='darwin';
  const tpl=[
    ...(isMac?[{role:'appMenu'}]:[]),
    {label:'Berkas',submenu:[
      {label:'Buka folder cadangan harian',click:()=>{const d=path.join(app.getPath('documents'),'Kasirku');fs.mkdirSync(d,{recursive:true});shell.openPath(d);}},
      {label:'Buka folder data aplikasi',click:()=>shell.openPath(app.getPath('userData'))},
      {type:'separator'},isMac?{role:'close',label:'Tutup jendela'}:{role:'quit',label:'Keluar'}]},
    {label:'Ubah',submenu:[{role:'undo',label:'Urungkan'},{role:'redo',label:'Ulangi'},{type:'separator'},{role:'cut',label:'Potong'},{role:'copy',label:'Salin'},{role:'paste',label:'Tempel'},{role:'selectAll',label:'Pilih semua'}]},
    {label:'Tampilan',submenu:[{role:'reload',label:'Muat ulang'},{type:'separator'},{role:'resetZoom',label:'Ukuran normal'},{role:'zoomIn',label:'Perbesar'},{role:'zoomOut',label:'Perkecil'},{type:'separator'},{role:'togglefullscreen',label:'Layar penuh'}]},
    {label:'Bantuan',submenu:[
      {label:'Tentang Kasirku',click:()=>dialog.showMessageBox(win,{type:'info',title:'Tentang Kasirku',message:'Kasirku Desktop '+app.getVersion(),detail:'Aplikasi kasir offline.\nData disimpan di komputer ini.\nCadangan harian: Documents\\Kasirku',buttons:['Tutup']})},
      ...(process.env.KASIRKU_DEVTOOLS?[{role:'toggleDevTools'}]:[])]}
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(tpl));
}

function createWindow(){
  const st=loadState();
  win=new BrowserWindow({x:st.x,y:st.y,width:st.width,height:st.height,minWidth:980,minHeight:640,show:false,backgroundColor:'#EDF1EF',title:'Kasirku',
    icon:path.join(__dirname,'build','icon.png'),autoHideMenuBar:true,
    webPreferences:{preload:path.join(__dirname,'preload.js'),contextIsolation:true,sandbox:true,nodeIntegration:false,spellcheck:false,devTools:!app.isPackaged||!!process.env.KASIRKU_DEVTOOLS}});
  if(st.max)win.maximize();
  win.once('ready-to-show',()=>win.show());
  win.on('close',saveState);
  win.webContents.setWindowOpenHandler(({url})=>{if(/^https:\/\//.test(url))shell.openExternal(url);return {action:'deny'};});
  win.webContents.on('will-navigate',(e,url)=>{if(url.indexOf(ORIGIN)!==0){e.preventDefault();if(/^https:\/\//.test(url))shell.openExternal(url);}});
  /* Bluetooth BLE: Chromium memanggil event ini berulang kali dengan daftar yang diperbarui */
  win.webContents.on('select-bluetooth-device',(ev,list,cb)=>{
    ev.preventDefault();
    let r=picks.bt;
    if(r&&!r.done){r.native=cb;r.list=list.slice();win.webContents.send('kasir:devices',{kind:'bt',list:r.list});return;}
    r={done:false,list:list.slice(),native:cb,timer:null};
    r.cb=id=>{if(r.done)return;r.done=true;clearTimeout(r.timer);picks.bt=null;try{r.native(id);}catch(e){}};
    r.timer=setTimeout(()=>r.cb(''),180000);
    picks.bt=r;win.webContents.send('kasir:devices',{kind:'bt',list:r.list});
  });
  win.loadURL(ORIGIN+'/');
  return win;
}

if(TEST||app.requestSingleInstanceLock()){
  app.on('second-instance',()=>{if(win){if(win.isMinimized())win.restore();win.focus();}});
  app.whenReady().then(()=>{
    protocol.handle('app',serve);
    wireDevices(session.defaultSession);
    buildMenu();createWindow();
    app.on('activate',()=>{if(BrowserWindow.getAllWindows().length===0)createWindow();});
  });
  app.on('window-all-closed',()=>{if(process.platform!=='darwin')app.quit();});
}
