"""Separate same-format/recommended comparative screen, not human equivalence certification.
Usage: QA_PYTHON scripts/phase7-compare-quality.py CORPUS CANDIDATE_QUALITY TRACK OUTPUT PROVIDER=COMPETITOR_QUALITY [...]
All paired thresholds were declared before candidate output selection. No resizing.
"""
from pathlib import Path
import json,sys,math,datetime
corpus,candidate,track,out=map(str,sys.argv[1:5])
if track not in ('same','recommended'):raise ValueError('Track must remain explicit')
m=json.loads((Path(corpus)/'manifest.json').read_text());fixtures={r['id']:r for r in m['fixtures']};c=json.loads(Path(candidate).read_text());competitors=[]
for arg in sys.argv[5:]:
 provider,file=arg.split('=',1)
 for row in json.loads(Path(file).read_text())['results']:competitors.append((provider,row))
def metrics(r):return r.get('white',{})
def photo(f):return any(s in f['category'].lower() for s in ('photograph','portrait'))
def alpha(r):return r.get('alphaExact') is True
def psnr_values(m):return float('inf') if m.get('infinitePsnr') else m.get('rgbPsnrDb')
def basic(r,f):
 if r.get('dimensionsPreserved') is not True or not alpha(r):return False
 if f.get('mode') in ('I;16','I;16B','I','F') and not r.get('rawSamplesExact'):return False
 if photo(f):return metrics(r).get('rgbGaussianSsim',0)>=.90 and metrics(r).get('lumaMsSsim',0)>=.985
 return True
def paired(a,b):
 for background in ('black','white'):
  am,bm=a.get(background,{}),b.get(background,{})
  ap,bp=psnr_values(am),psnr_values(bm)
  if not (am.get('rgbGaussianSsim',0)>=bm.get('rgbGaussianSsim',0)-.01 and am.get('lumaMsSsim',0)>=bm.get('lumaMsSsim',0)-.005 and ap is not None and bp is not None and ap>=bp-1.5):return False
 return True
rows=[]
for r in c['results']:
 f=fixtures[r['fixture']];pairs=[];excluded=[]
 for provider,b in competitors:
  if b.get('fixture')!=r['fixture']:continue
  if track=='same' and b['output']['format']!=r['output']['format']:excluded.append({'provider':provider,'reason':'Different output format excluded from same-format track'});continue
  if not basic(b,f):excluded.append({'provider':provider,'reason':'Reference fails dimensions/alpha/precision/photo floor'});continue
  pairs.append((provider,b))
 best=min(pairs,key=lambda x:x[1]['output']['bytes']) if pairs else None
 if not best:
  rows.append({'fixture':r['fixture'],'status':'NO_QUALIFYING_REFERENCE','excluded':excluded});continue
 provider,b=best;referenceSaving=1-b['output']['bytes']/b['input']['bytes'];eligible=referenceSaving>=.20;quality=basic(r,f) and paired(r,b);size=r['output']['bytes']<=b['output']['bytes']*1.10
 rows.append({'fixture':r['fixture'],'category':f['category'],'track':track,'inputBytes':r['input']['bytes'],'candidateFormat':r['output']['format'],'candidateBytes':r['output']['bytes'],'candidateSha256':r['output']['sha256'],'referenceProvider':provider,'referenceFormat':b['output']['format'],'referenceBytes':b['output']['bytes'],'referenceSha256':b['output']['sha256'],'ratioToReference':r['output']['bytes']/b['output']['bytes'],'eligibleCompressible':eligible,'candidateBasicQualityPassed':basic(r,f),'pairedQualityPassed':quality,'withinTenPercent':size,'competitiveScreenPassed':quality and size,'candidateMetrics':metrics(r),'referenceMetrics':metrics(b),'excluded':excluded,'status':'MEASURED_NEEDS_VISUAL_REVIEW'})
eligible=[r for r in rows if r.get('eligibleCompressible')];passed=[r for r in eligible if r['competitiveScreenPassed']]
report={'version':1,'timestamp':datetime.datetime.now(datetime.timezone.utc).isoformat(),'track':track,'criteria':{'sameDimensions':True,'alphaExact':True,'highPrecisionSamplesExact':True,'photoRgbSsimFloor':.90,'photoLumaMsSsimFloor':.985,'pairedRgbSsimMaxGap':.01,'pairedMsSsimMaxGap':.005,'pairedPsnrMaxGapDb':1.5,'pairedComposites':['black','white'],'compressibleReferenceSavingsAtLeast':.20,'candidateMaximumByteRatio':1.10,'targetProportion':.80},'eligibleCount':len(eligible),'passedCount':len(passed),'passedProportion':len(passed)/len(eligible) if eligible else None,'numericalTargetPassed':len(passed)/len(eligible)>=.80 if eligible else False,'humanVisualReview':'SEPARATE_REQUIRED; numerical screen alone does not certify comparable quality','cases':rows}
Path(out).parent.mkdir(parents=True,exist_ok=True);Path(out).write_text(json.dumps(report,indent=2,allow_nan=False)+'\n');print({k:report[k] for k in ['track','eligibleCount','passedCount','passedProportion','numericalTargetPassed']})
