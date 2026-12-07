"""Verify/import actual browser downloads. Never infer output identity from row order.
Usage: QA_PYTHON scripts/phase7-import-competitor.py CORPUS DOWNLOAD_DIR RESULTS_DIR
Reads batch*-receipt.json, maps actual download basenames to immutable inputs.
"""
from pathlib import Path
from PIL import Image,ImageOps
import json,hashlib,shutil,sys,re
corpus,downloads,dest=map(Path,sys.argv[1:4]);dest.mkdir(parents=True,exist_ok=True)
m=json.loads((corpus/'manifest.json').read_text());byname={r['file']:r for r in m['fixtures']};cases=[];seen=set();errors=[]
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
for receipt in sorted(downloads.glob('batch*-receipt.json')):
 for r in json.loads(receipt.read_text()):
  src=downloads/r['saved'];name=re.sub(r' \(\d+\)(?=\.[^.]+$)','',Path(r['path']).name)
  if name not in byname:errors.append({'receipt':receipt.name,'download':name,'error':'No exact source filename match'});continue
  f=byname[name];inp=corpus/'inputs'/f['file']
  if sha(inp)!=f['sha256'] or inp.stat().st_size!=f['bytes']:raise ValueError('Input manifest mismatch')
  with Image.open(src) as im:
   im.load();fmt=im.format;dims=list(ImageOps.exif_transpose(im).size)
  key=(f['id'],sha(src))
  if key in seen:continue
  seen.add(key);ext={'JPEG':'jpg','PNG':'png','WEBP':'webp','AVIF':'avif'}.get(fmt)
  if not ext:errors.append({'download':name,'error':'Unsupported independent output format '+fmt});continue
  filename=f["id"]+'-imagecompressor.'+ext;target=dest/filename
  if target.exists() and sha(target)!=sha(src):raise ValueError('Refuse to overwrite different measured output')
  shutil.copyfile(src,target)
  cases.append(dict(id=f['id']+'-imagecompressor',fixture=f['id'],provider='ImageCompressor.com',inputFile=f['file'],inputBytes=f['bytes'],inputSha256=f['sha256'],options={},repetition=1,elapsedMs=None,timingStatus='NOT_MEASURED; download completion timestamp is not processing duration',inspection={},outputBytes=target.stat().st_size,outputFile=filename,outputSha256=sha(target),outputFormat=fmt,displayDimensions=dims,dimensionsPreserved=dims==f['displayDimensions'],reductionPercent=(f['bytes']-target.stat().st_size)/f['bytes']*100,receipt=receipt.name,downloadedAt=r['at']))
report=dict(version=1,provider='ImageCompressor.com',source='Actual hosted UI download files; source matching by recorded downloaded filename, never index order',manifestSha256=sha(corpus/'manifest.json'),cases=cases,errors=errors)
(dest/'results.json').write_text(json.dumps(report,indent=2)+'\n');print(len(cases),'actual outputs imported;',len(errors),'unmapped records')
