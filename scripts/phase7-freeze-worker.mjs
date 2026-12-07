/** Freeze exact prepared worker bytes into a NEW local lab snapshot.
 * node scripts/phase7-freeze-worker.mjs [DEST=.qa-results/phase7/current-worker]
 * Public codec bytes must match baseline; the shared absolute codec URL serves
 * that immutable baseline. Never update a snapshot while a benchmark is running.
 */
import fs from 'node:fs'
import path from 'node:path'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
const dest=path.resolve(process.argv[2]||'.qa-results/phase7/current-worker'),src=path.resolve('public/image-worker'),baseline=path.resolve('.qa-results/phase7/baseline-worker')
if(fs.existsSync(dest)||fs.existsSync(dest+'-binding.json'))throw new Error('Refuse to overwrite a frozen snapshot or binding; choose a new directory')
const hash=b=>createHash('sha256').update(b).digest('hex'),rows=[]
function walk(dir,base=''){for(const entry of fs.readdirSync(dir,{withFileTypes:true})){const rel=path.join(base,entry.name);if(entry.isSymbolicLink())throw new Error('No symlinks in snapshot');if(entry.isDirectory())walk(path.join(dir,entry.name),rel);else{const b=fs.readFileSync(path.join(dir,entry.name));if(rel.endsWith('.mjs')&&!rel.startsWith('codecs/')){const owned=fs.readFileSync(path.join('workers',path.basename(rel)));if(!b.equals(owned))throw new Error('Prepared public module differs from source: '+rel)}if(rel.startsWith('codecs/')){const old=fs.readFileSync(path.join(baseline,rel));if(!b.equals(old))throw new Error('Shared immutable codec differs: '+rel)}rows.push({file:rel,bytes:b.length,sha256:hash(b)})}}}
walk(src);fs.cpSync(src,dest,{recursive:true,errorOnExist:true,force:false});const manifest={timestamp:new Date().toISOString(),baseCommit:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),trackedDiffSha256:hash(execFileSync('git',['diff','--binary'])),modules:rows};fs.writeFileSync(dest+'-binding.json',JSON.stringify(manifest,null,2)+'\n');console.log('Frozen',rows.length,'files at',dest)
