"""Independent Phase5 output verification and native RGB SSIM/PSNR plus luma MS-SSIM.
Usage: QA_PYTHON scripts/phase5-quality.py CORPUS RESULTS_JSON OUTPUT_DIR
MS-SSIM: five scales, standard weights .0448,.2856,.3001,.2363,.1333;
11x11 Gaussian sigma1.5 population moments, 2x2 average downsampling;
BT709 encoded-sRGB luma, black/white composites. Weights are normalized over usable scales; fewer scales are used if a downsampled dimension is below11. No Butteraugli claim.
"""
from pathlib import Path
import sys,json,hashlib,importlib.util,math
import numpy as np
from scipy.ndimage import gaussian_filter
spec=importlib.util.spec_from_file_location('quality',Path(__file__).with_name('image-quality-audit.py'));qa=importlib.util.module_from_spec(spec);spec.loader.exec_module(qa)

def msssim(x,y):
 weights=np.array([.0448,.2856,.3001,.2363,.1333]);terms=[];coeff=np.array([.2126,.7152,.0722]);x=x@coeff;y=y@coeff
 for level in range(5):
  if min(x.shape)<11:break
  mx=gaussian_filter(x,1.5,truncate=3.5);my=gaussian_filter(y,1.5,truncate=3.5)
  vx=gaussian_filter(x*x,1.5,truncate=3.5)-mx*mx;vy=gaussian_filter(y*y,1.5,truncate=3.5)-my*my;cov=gaussian_filter(x*y,1.5,truncate=3.5)-mx*my
  cs=(2*cov+(.03*255)**2)/(vx+vy+(.03*255)**2);lum=(2*mx*my+(.01*255)**2)/(mx*mx+my*my+(.01*255)**2)
  crop=(slice(5,-5),slice(5,-5));terms.append((float(np.mean(cs[crop])),float(np.mean((cs*lum)[crop]))))
  h,w=x.shape;h-=h%2;w-=w%2
  x=x[:h,:w].reshape(h//2,2,w//2,2).mean((1,3));y=y[:h,:w].reshape(h//2,2,w//2,2).mean((1,3))
 if not terms:return None
 ws=weights[:len(terms)];ws=ws/ws.sum();vals=[max(0,t[0]) for t in terms[:-1]]+[max(0,terms[-1][1])]
 return float(np.prod(np.asarray(vals)**ws))

if '--self-test' in sys.argv:
 x=np.arange(256*256*3,dtype=np.float64).reshape(256,256,3)%256
 assert abs(msssim(x,x)-1)<1e-12
 assert 0<=msssim(x,np.zeros_like(x))<1
 assert msssim(x[:8],x[:8]) is None
 print('MS-SSIM identity, perturbed and too-small checks pass');raise SystemExit(0)

corpus=Path(sys.argv[1]);result_path=Path(sys.argv[2]);dest=Path(sys.argv[3]);dest.mkdir(parents=True,exist_ok=True)
manifest=json.loads((corpus/'manifest.json').read_text());fixture={r['id']:r for r in manifest['fixtures']};benchmark=json.loads(result_path.read_text());rows=[];cache={}
if (dest/'quality.json').exists():
 for prior in json.loads((dest/'quality.json').read_text()).get('results',[]):
  cache[(prior['input']['sha256'],prior['output']['sha256'])]=prior
for case in benchmark['cases']:
 key=(case['inputSha256'],case['outputSha256'])
 original=corpus/'inputs'/case['inputFile'];out=result_path.parent/case['outputFile']
 if qa.digest(original)!=case['inputSha256'] or qa.digest(out)!=case['outputSha256']:raise ValueError('Hash mismatch')
 if key in cache:row=dict(cache[key],id=case['id'],metricsReusedExactHashes=True)
 else:
  original=corpus/'inputs'/case['inputFile'];out=result_path.parent/case['outputFile']
  if qa.digest(original)!=case['inputSha256'] or qa.digest(out)!=case['outputSha256']:raise ValueError('Hash mismatch')
  a,am=qa.decoded(original);b,bm=qa.decoded(out);row={'id':case['id'],'input':am,'output':bm,'dimensionsPreserved':a.shape==b.shape,'sameFormat':am['format']==bm['format'],'reductionPercent':100*(1-bm['bytes']/am['bytes'])}
  if a.shape==b.shape:
   row['alphaExact']=bool(np.array_equal(a[:,:,3],b[:,:,3]));row['pixelsExact']=bool(np.array_equal(a,b));row['white']=qa.metrics(qa.composite(a,255),qa.composite(b,255));row['white']['lumaMsSsim']=msssim(qa.composite(a,255),qa.composite(b,255))
   if np.all(a[:,:,3]==255) and np.all(b[:,:,3]==255):row['black']=row['white']
   else:row['black']=qa.metrics(qa.composite(a,0),qa.composite(b,0));row['black']['lumaMsSsim']=msssim(qa.composite(a,0),qa.composite(b,0))
   if '--no-sheets' not in sys.argv and case.get('repetition',1)==1 and (case.get('options',{}).get('quality') in [None,.80,.82,.78,.75] or '--sheets' in sys.argv):row['visualSheet']=qa.render_sheet(case['id'],a,b,dest)
  cache[key]=row
 row.update(fixture=case['fixture'],options=case['options'],elapsedMs=case['elapsedMs'],inspection=case['inspection'])
 row['rawSamplesExact']=row['input']['rawSampleSha256']==row['output']['rawSampleSha256']
 if row['input']['mode'] in ('I;16','I;16B','I','F') or row['output']['mode'] in ('I;16','I;16B','I','F'):row['qualityLimit']='RGBA8 display metrics do not evaluate full-depth samples. Separate oriented rawSampleSha256 equality is recorded; no16-bit fidelity claim from SSIM.'
 rows.append(row)
 (dest/'quality.json').write_text(json.dumps({'method':__doc__,'fixtureManifestSha256':qa.digest(corpus/'manifest.json'),'benchmarkSha256':qa.digest(result_path),'results':rows},indent=2,allow_nan=False)+'\n')
 print(case['id'],case['outputBytes'],round(row.get('white',{}).get('rgbGaussianSsim',0),6),round(row.get('white',{}).get('lumaMsSsim',0),6),flush=True)
