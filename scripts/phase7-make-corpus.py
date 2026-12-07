"""Immutable Phase7 corpus:33 hash-verified prior inputs,6 new licensed photo scenes,12 generated scenes.
Usage: QA_PYTHON scripts/phase7-make-corpus.py PRIOR_CORPUS OUTPUT
Requires QA-only Pillow,numpy,scikit-image. No private files or network requests.
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageOps
from skimage import data
import numpy as np
import json, hashlib, shutil, sys, math
source,root=map(Path,sys.argv[1:3])
if (root/'manifest.json').exists():raise SystemExit('Refuse to overwrite immutable corpus')
(root/'inputs').mkdir(parents=True,exist_ok=True)
prior=json.loads((source/'manifest.json').read_text());rows=[]
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
for r in prior['fixtures']:
 p=source/'inputs'/r['file']
 if sha(p)!=r['sha256'] or p.stat().st_size!=r['bytes']:raise ValueError('Prior fixture differs')
 shutil.copyfile(p,root/'inputs'/r['file']);rows.append(dict(r,provenance='Hash-verified Phase5 source'))
def save(im,name,category,scene,license='CC0-1.0',attribution='Deterministic generated benchmark scene',source=None,**opts):
 p=root/'inputs'/name;im.save(p,**opts)
 with Image.open(p) as d:
  profile=d.info.get('icc_profile');a=np.asarray(d.convert('RGBA'))[:,:,3]
  rows.append(dict(id=p.stem+('-'+d.format.lower() if p.stem.startswith('scene-') else '-webp' if p.suffix=='.webp' else ''),file=name,category=category,scene=scene,bytes=p.stat().st_size,sha256=sha(p),format=d.format,mime=Image.MIME[d.format],storedDimensions=list(d.size),displayDimensions=list(ImageOps.exif_transpose(d).size),mode=d.mode,transparency=bool(np.any(a!=255)),alphaSha256=hashlib.sha256(a.tobytes()).hexdigest(),colorProfileSha256=hashlib.sha256(profile).hexdigest() if profile else None,metadataKeys=sorted(d.info),exifTags={str(k):str(v) for k,v in d.getexif().items()},license=license,attribution=attribution,source=source,generation=opts,provenance='Phase7 new independent scene'))
rights={'astronaut':('Public domain','NASA Great Images / Eileen Collins'),'coffee':('CC0-1.0','Rachel Michetti / Pikolo Espresso Bar'),'camera':('CC0-1.0','Lav Varshney'),'chelsea':('CC0-1.0','Stefan van der Walt'),'rocket':('Public domain','SpaceX Photos / DSCOVR launch'),'hubble_deep_field':('Public domain','NASA / Hubble eXtreme Deep Field')}
for n,(lic,attribution) in rights.items():
 im=Image.fromarray(getattr(data,n)()).convert('RGB')
 for ext,opts in [('jpg',dict(quality=98,subsampling=0)),('png',dict(compress_level=1)),('webp',dict(quality=98,method=4))]:
  save(im,'scene-'+n+'.'+ext,'independent photograph',n,lic,attribution,'https://scikit-image.org/docs/stable/api/skimage.data.html#skimage.data.'+n,**opts)
font='/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
for i in range(12):
 w,h=[(960,640),(1280,720),(512,512)][i%3];x,y=np.meshgrid(np.arange(w),np.arange(h));kind=i%6
 if kind==0:
  im=Image.new('RGB',(w,h),'#f7f8f5');d=ImageDraw.Draw(im)
  for j in range(15):
   size=10+j%4*3;f=ImageFont.truetype(font,size);d.text((18,18+j*37),f'QA {i}-{j}: Fine text 0123456789 / € — readable edges',font=f,fill=(20+i*5,40,60))
 elif kind==1:
  im=Image.new('RGBA',(w,h),(0,0,0,0));d=ImageDraw.Draw(im)
  for j in range(18):
   xx=20+(j%6)*(w//6);yy=25+(j//6)*(h//3);d.rounded_rectangle((xx,yy,xx+65,yy+65),12,fill=(20+j*10,90,130,255 if i<6 else 30+j*12))
 elif kind==2:
  a=np.stack([(x*255//max(1,w-1)),(y*255//max(1,h-1)),np.clip(127+100*np.sin(x/130+y/180+i),0,255)],2).astype('uint8');im=Image.fromarray(a)
 elif kind==3:
  a=np.stack([127+80*np.sin(x/(3+i)),127+70*np.cos(y/(4+i)),127+70*np.sin((x+y)/(7+i))],2).astype('uint8');im=Image.fromarray(a);d=ImageDraw.Draw(im);d.text((25,25),'Fine colored detail '+str(i),font=ImageFont.truetype(font,24),fill='black')
 elif kind==4:
  rng=np.random.default_rng(20261207+i);im=Image.fromarray(rng.integers(0,256,(h,w,3),dtype='uint8'))
 else:
  im=Image.new('RGB',(w,h),'white');d=ImageDraw.Draw(im)
  for j in range(30):
   yy=10+j*max(1,(h-20)//30);d.line((10,yy,w-10,yy),fill=(j*7,30,100),width=1);d.text((18,yy),f'Table {i}-{j} | {12+i}.40 | 390 × 844',font=ImageFont.truetype(font,12),fill='black')
 categories=['fine text','transparent icon grid','gradient','colored fine detail','noise','table screenshot']
 save(im,f'generated-{i+1:02d}.png',categories[kind],f'generated-{i+1:02d}',compress_level=1)
for r in rows:
 with Image.open(root/'inputs'/r['file']) as d:
  r.setdefault('mime',Image.MIME[d.format]);r.setdefault('scene',r.get('source') or r['id']);r.setdefault('signatureHex',(root/'inputs'/r['file']).read_bytes()[:16].hex())
if len({r['id'] for r in rows})!=len(rows):raise ValueError('Fixture identifiers must be unique across formats')
manifest=dict(version=1,fixtureCount=len(rows),sourceManifestSha256=sha(source/'manifest.json'),licenseReference='https://scikit-image.org/docs/stable/api/skimage.data.html',independentNewPhotographScenes=list(rights),limitations=['33 inherited fixtures include variants of two original photographic scenes.','18 new photo files derive from six additional independent scenes.','Exact latest private owner2MB sample and competitor pair are unidentified; these fixtures are not its reproduction.'],fixtures=rows)
(root/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')
(root/'upload-groups.json').write_text(json.dumps([[str((root/'inputs'/r['file']).resolve()) for r in rows[i:i+20]] for i in range(0,len(rows),20)],indent=2)+'\n')
print('Created',len(rows),'fixtures',root)
