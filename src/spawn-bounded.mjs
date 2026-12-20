// Runs a child process with a time and output limit, and stops its whole process tree when one is reached.
import {spawn} from 'node:child_process';

export async function spawnBounded(bin,args,{cwd,timeoutMs=60000,maxOutput=20_000_000}={}){
  return new Promise((resolve,reject)=>{
    const child=spawn(bin,args,{cwd,stdio:['ignore','pipe','pipe'],shell:false,windowsHide:true,detached:process.platform!=='win32'});
    let stdout='',stderr='',bytes=0,stopped=false,reason='';
    let forceTimer;
    const stop=()=>{
      if(process.platform==='win32')spawn('taskkill',['/pid',String(child.pid),'/T','/F'],{stdio:'ignore',windowsHide:true}).on('error',()=>child.kill());
      else{
        try{process.kill(-child.pid,'SIGTERM');}catch{child.kill('SIGTERM');}
        forceTimer=setTimeout(()=>{try{process.kill(-child.pid,'SIGKILL');}catch{}},1000);
      }
    };
    const timer=setTimeout(()=>{reason='timeout';stopped=true;stop();},timeoutMs);
    for(const [stream,label] of [[child.stdout,'stdout'],[child.stderr,'stderr']])stream.on('data',b=>{
      if(stopped)return;
      bytes+=b.length;
      if(bytes>maxOutput&&!stopped){reason='output limit';stopped=true;stop();return;}
      if(label==='stdout')stdout+=b.toString();else stderr+=b.toString();
    });
    child.on('error',e=>{clearTimeout(timer);clearTimeout(forceTimer);reject(e);});
    child.on('close',(code,signal)=>{clearTimeout(timer);clearTimeout(forceTimer);resolve({code,signal,stdout,stderr,error:reason});});
  });
}
