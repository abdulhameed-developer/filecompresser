"""Independently import a real TinyPNG/iLoveIMG ZIP with exact upload fixture ledger.
Usage: QA_PYTHON scripts/phase7-import-tinypng.py CORPUS ZIP PAYLOAD OUTPUT [TinyPNG|iLoveIMG]
Does not infer source identity from download order. Automatic conversion was
unchecked in the recorded browser session; actual output formats are decoded.
"""
from pathlib import Path
from PIL import Image,ImageOps
import zipfile,json,hashlib,sys,io
corpus,archive,payload,dest=map(Path,sys.argv[1:5]);dest.mkdir(parents=True,exist_ok=True)
provider=sys.argv[5] if len(sys.argv)>5 else 'TinyPNG'
if provider not in ('TinyPNG','iLoveIMG'):raise ValueError('Provider must identify the recorded hosted service')
slug=provider.lower()
m=json.loads((corpus/'manifest.json').read_text());by={f['file']:f for f in m['fixtures']};uploaded=json.loads(payload.read_text());selected={r['file']:r for r in uploaded};rows=[]
def sha(b):return hashlib.sha256(b).hexdigest()
for name,f in selected.items():
 if name not in by or f['sha256']!=by[name]['sha256'] or f['bytes']!=by[name]['bytes']:raise ValueError('Upload ledger differs from corpus')
with zipfile.ZipFile(archive) as z:
 if z.testzip() is not None:raise ValueError('Actual download ZIP CRC fails')
 if len(z.namelist())!=len(set(z.namelist())) or set(z.namelist())!=set(selected):raise ValueError('Missing/unrecorded ZIP entries')
 for name in z.namelist():
  f=by[name];data=z.read(name);inp=(corpus/'inputs'/name).read_bytes()
  if sha(inp)!=f['sha256']:raise ValueError('Source bytes changed')
  with Image.open(io.BytesIO(data)) as im:im.load();fmt=im.format;dims=list(ImageOps.exif_transpose(im).size)
  ext={'JPEG':'jpg','PNG':'png','WEBP':'webp','AVIF':'avif'}[fmt];filename=f['id']+'-'+slug+'.'+ext;target=dest/filename
  if target.exists() and sha(target.read_bytes())!=sha(data):raise ValueError('Refuse different output overwrite')
  target.write_bytes(data);rows.append(dict(id=f['id']+'-'+slug,fixture=f['id'],provider=provider,inputFile=f['file'],inputBytes=f['bytes'],inputSha256=f['sha256'],options=({'automaticConversion':False,'otherEncoderSettings':'NOT_EXPOSED'} if provider=='TinyPNG' else {'defaultControls':'No settings exposed'}),repetition=1,elapsedMs=None,timingStatus='NOT_MEASURED',inspection={},outputFile=filename,outputBytes=len(data),outputSha256=sha(data),outputFormat=fmt,displayDimensions=dims,dimensionsPreserved=dims==f['displayDimensions']))
report={'version':1,'provider':provider,'source':'Actual hosted ZIP download and exact browser upload ledger; native format/dimensions/hash verified','archiveSha256':sha(archive.read_bytes()),'payloadSha256':sha(payload.read_bytes()),'cases':rows,'errors':[]};(dest/'results.json').write_text(json.dumps(report,indent=2)+'\n');print(len(rows),'actual',provider,'output downloads imported')
