'use strict';
/* Kirim byte mentah (ESC/POS) ke printer yang terpasang di sistem operasi.
   Windows: winspool lewat PowerShell (datatype RAW). macOS/Linux: lp -o raw. */
const fs=require('fs');
const os=require('os');
const path=require('path');
const cp=require('child_process');

const PS_SCRIPT=String.raw`param([Parameter(Mandatory=$true)][string]$Printer,[Parameter(Mandatory=$true)][string]$Path)
$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public class KasirRawPrinter {
  [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
  public class DOCINFOW {
    [MarshalAs(UnmanagedType.LPWStr)] public string pDocName;
    [MarshalAs(UnmanagedType.LPWStr)] public string pOutputFile;
    [MarshalAs(UnmanagedType.LPWStr)] public string pDataType;
  }
  [DllImport("winspool.drv", EntryPoint = "OpenPrinterW", SetLastError = true, CharSet = CharSet.Unicode, ExactSpelling = true)]
  public static extern bool OpenPrinter(string szPrinter, out IntPtr hPrinter, IntPtr pd);
  [DllImport("winspool.drv", EntryPoint = "ClosePrinter", SetLastError = true, ExactSpelling = true)]
  public static extern bool ClosePrinter(IntPtr hPrinter);
  [DllImport("winspool.drv", EntryPoint = "StartDocPrinterW", SetLastError = true, CharSet = CharSet.Unicode, ExactSpelling = true)]
  public static extern int StartDocPrinter(IntPtr hPrinter, int level, [In, MarshalAs(UnmanagedType.LPStruct)] DOCINFOW di);
  [DllImport("winspool.drv", EntryPoint = "EndDocPrinter", SetLastError = true, ExactSpelling = true)]
  public static extern bool EndDocPrinter(IntPtr hPrinter);
  [DllImport("winspool.drv", EntryPoint = "StartPagePrinter", SetLastError = true, ExactSpelling = true)]
  public static extern bool StartPagePrinter(IntPtr hPrinter);
  [DllImport("winspool.drv", EntryPoint = "EndPagePrinter", SetLastError = true, ExactSpelling = true)]
  public static extern bool EndPagePrinter(IntPtr hPrinter);
  [DllImport("winspool.drv", EntryPoint = "WritePrinter", SetLastError = true, ExactSpelling = true)]
  public static extern bool WritePrinter(IntPtr hPrinter, IntPtr pBytes, int dwCount, out int dwWritten);

  public static void Send(string printer, byte[] data) {
    IntPtr h;
    if (!OpenPrinter(printer, out h, IntPtr.Zero))
      throw new Exception("Printer tidak bisa dibuka (kode " + Marshal.GetLastWin32Error() + "). Periksa nama printer dan pastikan printer menyala.");
    IntPtr buf = IntPtr.Zero;
    bool doc = false, page = false;
    try {
      DOCINFOW di = new DOCINFOW();
      di.pDocName = "Kasirku struk";
      di.pDataType = "RAW";
      if (StartDocPrinter(h, 1, di) == 0)
        throw new Exception("Printer menolak pekerjaan cetak (kode " + Marshal.GetLastWin32Error() + ").");
      doc = true;
      if (!StartPagePrinter(h))
        throw new Exception("Printer tidak siap (kode " + Marshal.GetLastWin32Error() + ").");
      page = true;
      buf = Marshal.AllocCoTaskMem(data.Length);
      Marshal.Copy(data, 0, buf, data.Length);
      int written;
      if (!WritePrinter(h, buf, data.Length, out written) || written != data.Length)
        throw new Exception("Data tidak terkirim penuh ke printer (" + written + " dari " + data.Length + " byte).");
    } finally {
      if (buf != IntPtr.Zero) Marshal.FreeCoTaskMem(buf);
      if (page) EndPagePrinter(h);
      if (doc) EndDocPrinter(h);
      ClosePrinter(h);
    }
  }
}
"@
$bytes = [System.IO.File]::ReadAllBytes($Path)
[KasirRawPrinter]::Send($Printer, $bytes)
`;

function run(execFile,cmd,args,opts){
  return new Promise((resolve,reject)=>{
    execFile(cmd,args,Object.assign({windowsHide:true,timeout:30000},opts||{}),(err,stdout,stderr)=>{
      if(err){const m=String(stderr||stdout||err.message||'').trim().split(/\r?\n/).filter(Boolean).slice(0,3).join(' ');reject(new Error(m||err.message));}
      else resolve(String(stdout||''));
    });
  });
}

async function rawPrint(name,bytes,opt){
  opt=opt||{};
  const platform=opt.platform||process.platform;
  const execFile=opt.execFile||cp.execFile;
  const dir=opt.dir||os.tmpdir();
  name=String(name||'');
  if(!name||name.length>256||/[\0\r\n]/.test(name))throw new Error('Nama printer tidak valid');
  const buf=Buffer.from(bytes);
  if(!buf.length)throw new Error('Tidak ada data untuk dicetak');
  if(buf.length>8*1024*1024)throw new Error('Data cetak terlalu besar');
  const tmp=path.join(dir,'kasirku-print-'+process.pid+'-'+Date.now()+'-'+Math.random().toString(36).slice(2,8)+'.bin');
  fs.writeFileSync(tmp,buf);
  try{
    if(platform==='win32'){
      const ps=path.join(dir,'kasirku-rawprint.ps1');
      if(!fs.existsSync(ps)||fs.readFileSync(ps,'utf8')!==PS_SCRIPT)fs.writeFileSync(ps,'﻿'+PS_SCRIPT,'utf8');
      await run(execFile,'powershell.exe',['-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',ps,'-Printer',name,'-Path',tmp]);
    }else{
      await run(execFile,'lp',['-d',name,'-o','raw',tmp]);
    }
  }finally{try{fs.unlinkSync(tmp);}catch(e){}}
  return {ok:true,bytes:buf.length};
}
module.exports={rawPrint,PS_SCRIPT};
