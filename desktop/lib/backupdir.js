'use strict';
const fs=require('fs');
const path=require('path');
const KEEP=14;
const NAME=/^kasirku-\d{4}-\d{2}-\d{2}\.json$/;
function saveBackup(baseDir,name,text){
  if(!NAME.test(String(name)))throw new Error('Nama file cadangan tidak valid');
  if(typeof text!=='string'||text.length>512*1024*1024)throw new Error('Isi cadangan tidak valid');
  const dir=path.join(baseDir,'Kasirku');
  fs.mkdirSync(dir,{recursive:true});
  const file=path.join(dir,name),tmp=file+'.tmp';
  fs.writeFileSync(tmp,text,'utf8');fs.renameSync(tmp,file);
  const names=fs.readdirSync(dir).filter(n=>NAME.test(n)).sort();
  names.slice(0,Math.max(0,names.length-KEEP)).forEach(n=>{try{fs.unlinkSync(path.join(dir,n));}catch(e){}});
  return {path:file,dir};
}
module.exports={saveBackup,KEEP};
