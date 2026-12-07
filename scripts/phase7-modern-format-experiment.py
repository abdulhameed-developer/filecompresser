"""QA-only native AVIF/WebP experiment. Does not simulate browser-WASM startup.
Usage: QA_PYTHON scripts/phase7-modern-format-experiment.py CORPUS OUTPUT
Three independent photographic scenes, bounded native encoder settings. Settings
are not asserted perceptually equivalent merely because their numbers match.
"""
from pathlib import Path
from PIL import Image,ImageOps,features,__version__
import json,hashlib,sys,time
corpus,dest=map(Path,sys.argv[1:3]);dest.mkdir(parents=True,exist_ok=True)
m=json.loads((corpus/'manifest.json').read_text());selected=['landscape-photo.png','scene-astronaut.png','scene-hubble_deep_field.png'];rows=[]
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
for name in selected:
 f=next(r for r in m['fixtures'] if r['file']==name);inp=corpus/'inputs'/name
 if sha(inp)!=f['sha256']:raise ValueError('Source hash mismatch')
 im=ImageOps.exif_transpose(Image.open(inp)).convert('RGB')
 for fmt,q,opts in [('WEBP',80,{'method':4}),('AVIF',70,{'speed':8}),('AVIF',80,{'speed':8})]:
  out=dest/(f['id']+'-native-'+fmt.lower()+'-q'+str(q)+'.'+fmt.lower());started=time.perf_counter();im.save(out,format=fmt,quality=q,**opts);encodingMs=(time.perf_counter()-started)*1000
  started=time.perf_counter()
  with Image.open(out) as check:check.load();dims=list(check.size)
  decodingMs=(time.perf_counter()-started)*1000
  rows.append(dict(id=out.stem,fixture=f['id'],inputFile=name,inputBytes=f['bytes'],inputSha256=f['sha256'],options={'format':fmt,'quality':q,**opts},repetition=1,elapsedMs=encodingMs,inspection={},outputFile=out.name,outputBytes=out.stat().st_size,outputSha256=sha(out),displayDimensions=dims,nativeEncodingMs=encodingMs,nativeDecodingMs=decodingMs))
report=dict(version=1,method=__doc__,Pillow=__version__,nativeFeatures=features.get_supported(),timingLimit='One native encode/decode observation per setting; no median/p95, browser initialization, WASM payload or mobile claim.',cases=rows,errors=[])
(dest/'results.json').write_text(json.dumps(report,indent=2)+'\n');print(json.dumps([{'id':r['id'],'bytes':r['outputBytes'],'nativeMs':round(r['elapsedMs'])} for r in rows],indent=2))
