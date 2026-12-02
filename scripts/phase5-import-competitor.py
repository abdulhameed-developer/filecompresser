"""Bind native downloaded competitor files to exact corpus inputs by basename.
Usage: python scripts/phase5-import-competitor.py CORPUS DOWNLOAD_DIR PROVIDER RESULT_JSON
Only exact fixture filenames accepted. Download capture/timing receipts remain separate.
"""
import sys,json,hashlib
from pathlib import Path
from PIL import Image
corpus,downloads,provider,out=Path(sys.argv[1]),Path(sys.argv[2]),sys.argv[3],Path(sys.argv[4]);out.parent.mkdir(parents=True,exist_ok=True)
rows=[]
for f in json.loads((corpus/'manifest.json').read_text())['fixtures']:
 p=downloads/f['file']
 if not p.is_file():continue
 source=corpus/'inputs'/f['file'];sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
 if sha(source)!=f['sha256']:raise ValueError('Input hash mismatch')
 with Image.open(p) as im:
  rows.append({'id':provider+'-'+f['id'],'fixture':f['id'],'inputFile':f['file'],'inputBytes':f['bytes'],'inputSha256':f['sha256'],'options':{'provider':provider,'mode':'observed-native-default'},'repetition':1,'elapsedMs':None,'outputFile':str(p.resolve().relative_to(out.parent.resolve())) if p.resolve().is_relative_to(out.parent.resolve()) else __import__('os').path.relpath(p.resolve(),out.parent.resolve()),'outputBytes':p.stat().st_size,'outputSha256':sha(p),'inspection':{'inputFormat':f['format'].lower(),'outputFormat':im.format.lower(),'width':im.width,'height':im.height}})
out.write_text(json.dumps({'method':'Native downloaded files supplied separately; exact corpus filename/hash binding, no encoder timing invented','provider':provider,'cases':rows,'errors':[]},indent=2)+'\n');print(provider,len(rows))
