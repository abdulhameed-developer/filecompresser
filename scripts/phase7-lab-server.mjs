/** Loopback-only Phase7 real browser-worker lab. Never accepts uploads or writes.
 * node scripts/phase7-lab-server.mjs [PORT=3521] [QA_ROOT=.qa-results/phase7]
 * Open /?run=1&snapshot=baseline&track=same; results download only on explicit click.
 * No alternative browser driver. Run through the owner's built-in browser.
 */
import { createServer } from 'node:http'
import { readFileSync, statSync } from 'node:fs'
import path from 'node:path'
const port = Number(process.argv[2] || 3521)
const qa = path.resolve(process.argv[3] || '.qa-results/phase7')
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error('Invalid localhost port')
const mime = { '.mjs': 'text/javascript', '.js': 'text/javascript', '.wasm': 'application/wasm', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg' }
const html = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Phase7 actual worker lab</title><style>body{font:16px system-ui;max-width:1000px;margin:2rem auto;padding:1rem}button,a{padding:12px;display:inline-block}pre{white-space:pre-wrap}#progress{font-weight:bold}</style><h1>Phase7 actual worker benchmark</h1><p>Local generated/licensed fixtures. Every source is hash-verified before and after processing. The two comparison tracks stay separate.</p><p id="progress">Ready</p><button id="start">Start benchmark</button><a id="download" hidden>Download actual outputs and receipt ZIP</a><pre id="log"></pre><script type="module" src="/lab.mjs"></script>`
const lab = String.raw`
import {zipSync,strToU8} from '/fflate.mjs';
const params=new URLSearchParams(location.search),snapshot=params.get('snapshot')||'current',track=params.get('track')||'same';
if(!/^(?:baseline|experiment|current\d{0,2})$/.test(snapshot)||!['same','recommended','experiment'].includes(track))throw new Error('Invalid track/snapshot');
const progress=document.querySelector('#progress'),log=document.querySelector('#log'),button=document.querySelector('#start');
const digest=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
let running=false;
async function start(){if(running)return;running=true;button.disabled=true;
const manifestResponse=await fetch('/manifest.json'),manifestBytes=await manifestResponse.arrayBuffer(),manifest=JSON.parse(new TextDecoder().decode(manifestBytes));
const filter=params.get('filter')?.split(','),fixtures=manifest.fixtures.filter(f=>!filter||filter.includes(f.id));
const qualities=track==='experiment'?(params.get('qualities')||'80,88,92,95').split(',').map(Number):[null];if(qualities.some(q=>q!==null&&(!Number.isInteger(q)||q<1||q>100)))throw new Error('Invalid quality');const requestedFormat=params.get('format')||'webp';if(!['jpeg','png','webp'].includes(requestedFormat))throw new Error('Invalid experiment format');const repetitions=Number(params.get('repeats')||1);if(!Number.isInteger(repetitions)||repetitions<1||repetitions>5)throw new Error('Invalid repeat count');
const report={version:1,timestamp:new Date().toISOString(),snapshot,track,manifestSha256:await digest(manifestBytes),userAgent:navigator.userAgent,timingDefinition:'From Worker creation/postMessage through actual result delivery; excludes fixture fetch and output hashing/ZIP. Each trial creates and terminates its own worker; later trials have warm HTTP cache, not reused encoders.',cases:[],errors:[]},files={};window.phase7Report=report;
let count=0;
for(const fixture of fixtures){for(const quality of qualities)for(let repetition=1;repetition<=repetitions;repetition++){progress.textContent='Processing '+(++count)+'/'+(fixtures.length*repetitions*qualities.length)+' '+fixture.file+' / '+track+' / '+snapshot;
try{const source=await(await fetch('/inputs/'+encodeURIComponent(fixture.file))).arrayBuffer();if(source.byteLength!==fixture.bytes||await digest(source)!==fixture.sha256)throw new Error('Source manifest mismatch');
const file=new File([source],fixture.file,{type:fixture.mime||({JPEG:'image/jpeg',PNG:'image/png',WEBP:'image/webp'}[fixture.format])});
const options=track==='experiment'?{mode:'balanced',outputPolicy:'original',outputFormat:requestedFormat,quality:quality/100}:{mode:'recommended',pngMode:'recommended',outputPolicy:track==='same'?'original':'recommended'};
const started=performance.now(),stages=[],worker=new Worker('/'+snapshot+'/image-worker/image-engine.mjs',{type:'module'});
const result=await new Promise((resolve,reject)=>{const timeout=setTimeout(()=>{worker.terminate();reject(new Error('180-second trial deadline'));},180000);worker.onerror=e=>{clearTimeout(timeout);worker.terminate();reject(new Error(e.message||'Worker failed'));};worker.onmessage=({data})=>{if(data.type==='progress'){stages.push({atMs:performance.now()-started,progress:data.progress,message:data.message});return;}clearTimeout(timeout);worker.terminate();if(data.type==='error')reject(new Error(data.code+': '+data.message));else resolve(data.result);};worker.postMessage({file,options});});
const elapsedMs=performance.now()-started,bytes=await result.blob.arrayBuffer(),outputSha256=await digest(bytes),inputAfterSha256=await digest(await file.arrayBuffer());if(inputAfterSha256!==fixture.sha256||file.size!==fixture.bytes)throw new Error('Input bytes changed');if(bytes.byteLength!==result.blob.size)throw new Error('Result Blob size mismatch');
const format=result.inspection.outputFormat,ext=format==='jpeg'?'jpg':format,id=fixture.id+'-'+track+(quality===null?'':'-q'+quality)+'-'+repetition,outputFile=id+'.'+ext;
files[outputFile]=new Uint8Array(bytes);const row={id,fixture:fixture.id,inputFile:fixture.file,inputBytes:fixture.bytes,inputSha256:fixture.sha256,inputAfterSha256,fileSize:file.size,inputMimeType:file.type,outputMimeType:result.blob.type,options,repetition,elapsedMs,stages,outcome:result.outcome,inspection:result.inspection,outputBytes:bytes.byteLength,blobSize:result.blob.size,outputSha256,outputFile,reductionPercent:(fixture.bytes-bytes.byteLength)/fixture.bytes*100};report.cases.push(row);log.textContent+=fixture.file+' '+fixture.bytes+' → '+bytes.byteLength+' bytes, '+Math.round(elapsedMs)+' ms\n';
}catch(e){report.errors.push({fixture:fixture.id,repetition,error:String(e)});log.textContent+='FAILED '+fixture.file+': '+e+'\n';}
window.phase7Report=report;
}}
report.completedAt=new Date().toISOString();files['results.json']=strToU8(JSON.stringify(report,null,2)+'\n');files['fixture-manifest.json']=new Uint8Array(manifestBytes);
const archive=zipSync(files,{level:0}),anchor=document.querySelector('#download');anchor.href=URL.createObjectURL(new Blob([archive],{type:'application/zip'}));anchor.download='phase7-'+snapshot+'-'+track+'.zip';anchor.hidden=false;progress.textContent='COMPLETE: '+report.cases.length+' passed / '+report.errors.length+' failed, '+snapshot+' / '+track;button.textContent='Finished';document.title=progress.textContent;window.phase7ArchiveBytes=archive.length;}
button.addEventListener('click',()=>start().catch(e=>{progress.textContent='FAILED '+e;log.textContent+=e.stack;}));if(params.get('run')==='1')button.click();
`
function selected(file, root) {
 const resolved=path.resolve(root,file)
 if (!resolved.startsWith(root+path.sep)) throw new Error('Path traversal')
 if (!statSync(resolved).isFile()) throw new Error('Not a file')
 return resolved
}
createServer((req,res)=>{
 try {
  if (!['GET','HEAD'].includes(req.method)) {res.writeHead(405);res.end();return}
  const u=new URL(req.url,'http://127.0.0.1:'+port),pathname=decodeURIComponent(u.pathname)
  let body,type
  if(pathname==='/'){body=html;type='text/html'}
  else if(pathname==='/lab.mjs'){body=lab;type='text/javascript'}
  else if(pathname==='/fflate.mjs'){body=readFileSync('node_modules/fflate/esm/browser.js');type='text/javascript'}
  else {
   let file
   if(pathname==='/manifest.json')file=path.join(qa,'corpus/manifest.json')
   else if(pathname.startsWith('/inputs/'))file=selected(pathname.slice(8),path.join(qa,'corpus/inputs'))
   else if(pathname.startsWith('/baseline/image-worker/'))file=selected(pathname.slice(23),path.join(qa,'baseline-worker'))
   else if(pathname.startsWith('/experiment/image-worker/'))file=selected(pathname.slice(25),path.join(qa,'experiment-worker'))
   else if(/^\/current\d{0,2}\/image-worker\//.test(pathname)){const match=/^\/(current\d{0,2})\/image-worker\/(.+)$/.exec(pathname);file=selected(match[2],path.join(qa,match[1]+'-worker'))}
   else if(pathname.startsWith('/image-worker/'))file=selected(pathname.slice(14),path.join(qa,'baseline-worker'))
   else {res.writeHead(404);res.end('Not found');return}
   body=readFileSync(file);type=mime[path.extname(file)]||'application/octet-stream'
  }
  res.writeHead(200,{'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(req.method==='HEAD'?undefined:body)
 }catch{res.writeHead(404,{'Content-Type':'text/plain'});res.end('Not found')}
}).listen(port,'127.0.0.1',()=>console.log('Phase7 lab http://127.0.0.1:'+port))
