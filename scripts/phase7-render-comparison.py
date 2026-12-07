"""Render measured real files as overview + unscaled native crops; never overwrite inputs.
Usage: QA_PYTHON scripts/phase7-render-comparison.py CORPUS BASE_RESULTS COMP_RESULTS CANDIDATE_RESULTS OUTPUT
Candidate dataset may be a fixed-quality experiment; defaults are not inferred.
"""
from pathlib import Path
from PIL import Image,ImageDraw,ImageOps,ImageCms
import json,sys,hashlib,io
def display_rgba(path):
 # Match the independent auditor: orient and interpret each embedded profile,
 # then render all columns in sRGB. No geometry resampling is performed.
 with Image.open(path) as source:
  source.load();image=ImageOps.exif_transpose(source);rgba=image.convert('RGBA');profile=source.info.get('icc_profile')
  if profile:
   color=image if image.mode in ('CMYK','LAB','L') else image.convert('RGB')
   rgb=ImageCms.profileToProfile(color,ImageCms.ImageCmsProfile(io.BytesIO(profile)),ImageCms.createProfile('sRGB'),outputMode='RGB');rgb.putalpha(rgba.getchannel('A'));rgba=rgb
  return rgba.copy()

if sys.argv[1]=='--config':
 config,out=map(Path,sys.argv[2:4]);out.mkdir(parents=True,exist_ok=True);figures=json.loads(config.read_text());receipts=[]
 for fig in figures:
  columns=len(fig['files']);alpha=fig.get('alpha',False);sheet=Image.new('RGB',(columns*360,980 if alpha else 620),'#eef0ed');draw=ImageDraw.Draw(sheet);draw.text((8,8),fig['title'],fill='black');record={'figure':fig['id'],'cropBox':fig['cropBox'],'colorManagement':'ICC interpreted to sRGB; EXIF orientation normalized; alpha retained; native crops not resized','rendererSha256':hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),'files':[]}
  for i,row in enumerate(fig['files']):
   path=Path(row['path']);raw=path.read_bytes();digest=hashlib.sha256(raw).hexdigest()
   if digest!=row['sha256']:raise ValueError('Measured file hash differs')
   im=display_rgba(path);x=i*360;draw.text((x+8,30),row['label'],fill='black');draw.text((x+8,48),str(len(raw))+' bytes / '+str(im.width)+'x'+str(im.height),fill='black')
   for bg,y in ([(255,76),(0,530)] if alpha else [(255,76)]):
    rgb=Image.alpha_composite(Image.new('RGBA',im.size,(bg,bg,bg,255)),im).convert('RGB');overview=rgb.copy();overview.thumbnail((344,150 if alpha else 240),Image.Resampling.LANCZOS);sheet.paste(overview,(x+(360-overview.width)//2,y));cy=y+(170 if alpha else 276);draw.text((x+8,cy-18),('White' if bg else 'Black')+' background / native pixels',fill='black');sheet.paste(rgb.crop(fig['cropBox']),(x,cy))
   record['files'].append({'label':row['label'],'sha256':digest,'bytes':len(raw),'path':str(path)})
  target=out/(fig['id']+'.png');sheet.save(target,compress_level=1);record['sheet']=target.name;record['sheetSha256']=hashlib.sha256(target.read_bytes()).hexdigest();receipts.append(record)
 (out/'render-receipt.json').write_text(json.dumps(receipts,indent=2)+'\n');print('Rendered',len(receipts),'hash-verified native comparison figures');raise SystemExit(0)
corpus,base,comp,candidate,out=map(Path,sys.argv[1:6]);out.mkdir(parents=True,exist_ok=True)
m=json.loads((corpus/'manifest.json').read_text());fixtures={r['id']:r for r in m['fixtures']};datasets=[]
for path in [base,comp,candidate]:datasets.append((path.parent,json.loads(path.read_text())['cases']))
chosen=['landscape-photo','scene-astronaut-png','scene-hubble_deep_field-png'];receipt=[]
for name in chosen:
 f=fixtures[name];files=[('Original',corpus/'inputs'/f['file'])]
 for label,(root,rows) in zip(['Previous default','ImageCompressor default','WebP explicit95 experiment'],datasets):
  row=next(r for r in rows if r['fixture']==name and (label!='WebP explicit95 experiment' or r['options'].get('quality')==.95));p=root/row['outputFile']
  if hashlib.sha256(p.read_bytes()).hexdigest()!=row['outputSha256']:raise ValueError('Measured output differs')
  files.append((label,p))
 images=[display_rgba(p).convert('RGB') for _,p in files];w,h=images[0].size
 if not all(im.size==(w,h) for im in images):raise ValueError('Different dimensions; do not resize to compare')
 left,top=max(0,(w-360)//2),max(0,(h-260)//2);crop=(left,top,min(w,left+360),min(h,top+260));sheet=Image.new('RGB',(1440,620),'#eef0ed');d=ImageDraw.Draw(sheet);d.text((8,8),name+' — actual output files; overview and native pixels; explicit95 is calibration, not accepted default',fill='black')
 for i,((label,p),im) in enumerate(zip(files,images)):
  x=i*360;d.text((x+8,30),label,fill='black');d.text((x+8,48),str(p.stat().st_size)+' bytes / '+str(w)+'x'+str(h),fill='black');overview=im.copy();overview.thumbnail((344,240),Image.Resampling.LANCZOS);sheet.paste(overview,(x+(360-overview.width)//2,76));d.text((x+8,326),'Native center crop (1 image pixel =1 sheet pixel)',fill='black');sheet.paste(im.crop(crop),(x,352))
 target=out/(name+'-fourway-native.png');sheet.save(target,compress_level=1);receipt.append({'fixture':name,'sheet':target.name,'sheetSha256':hashlib.sha256(target.read_bytes()).hexdigest(),'cropBox':list(crop),'files':[{'label':label,'path':str(p),'sha256':hashlib.sha256(p.read_bytes()).hexdigest(),'bytes':p.stat().st_size} for label,p in files]})
(out/'render-receipt.json').write_text(json.dumps(receipt,indent=2)+'\n');print('Rendered',len(receipt),'native measured comparisons')
