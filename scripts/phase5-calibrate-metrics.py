"""Small independent QA calibration, not a new app dependency.
Requires sewar0.4.10 in the isolated QA environment. Compares the actual shipped
benchmark function to sewar's independently implemented Gaussian SSIM/CS at each
scale using our explicitly declared2x2 pooling and normalized weights. Standard
sewar whole-MS values are also reported; its pooling phase/weight convention
is different, so those are not falsely asserted bit-identical.
"""
import ast,json,hashlib,sys,importlib.metadata
from pathlib import Path
import numpy as np
from scipy.ndimage import gaussian_filter
from sewar.full_ref import ssim,msssim as sewar_ms
from sewar.utils import Filter
source=Path(__file__).with_name('phase5-quality.py');tree=ast.parse(source.read_text());fn=next(n for n in tree.body if isinstance(n,ast.FunctionDef) and n.name=='msssim');scope={'np':np,'gaussian_filter':gaussian_filter};exec(compile(ast.Module(body=[fn],type_ignores=[]),str(source),'exec'),scope);actual=scope['msssim']
def reference(a,b):
 a=a@np.array([.2126,.7152,.0722]);b=b@np.array([.2126,.7152,.0722]);terms=[]
 for _ in range(5):
  if min(a.shape)<11:break
  score,cs=ssim(a,b,ws=11,MAX=255,fltr_specs={'fltr':Filter.GAUSSIAN,'sigma':1.5,'ws':11},mode='valid');terms.append((cs,score));h,w=a.shape;h-=h%2;w-=w%2;a=a[:h,:w].reshape(h//2,2,w//2,2).mean((1,3));b=b[:h,:w].reshape(h//2,2,w//2,2).mean((1,3))
 weights=np.array([.0448,.2856,.3001,.2363,.1333])[:len(terms)];weights/=weights.sum();values=[max(0,t[0]) for t in terms[:-1]]+[max(0,terms[-1][1])];return float(np.prod(np.asarray(values)**weights))
rng=np.random.default_rng(20261202);x,y=np.meshgrid(np.arange(256),np.arange(256));smooth=np.stack([x,y,(x+y)/2],axis=2).astype(float);texture=rng.integers(0,256,(256,256,3)).astype(float)
vectors=[('illumination-shift',smooth,np.clip(smooth+7,0,255)),('structured-blur',texture,gaussian_filter(texture,sigma=(.4,.4,0))),('sparse-sharp-perturbation',smooth,np.where(((x%17==0)|(y%19==0))[...,None],255-smooth,smooth))];rows=[]
for name,a,b in vectors:
 score=actual(a,b);ref=reference(a,b);delta=abs(score-ref);assert delta<1e-9,(name,score,ref)
 whole=float(sewar_ms(a@np.array([.2126,.7152,.0722]),b@np.array([.2126,.7152,.0722]),MAX=255))
 rows.append({'vector':name,'inputVectorSha256':hashlib.sha256(a.tobytes()).hexdigest(),'perturbedVectorSha256':hashlib.sha256(b.tobytes()).hexdigest(),'actualDeclaredMsSsim':score,'independentSewarScaleReference':ref,'absoluteDifference':delta,'sewarWholeMsDifferentPoolingConvention':whole,'referencePassed':True})
report={'method':__doc__,'qaOnlyReferenceLibrary':'sewar','version':importlib.metadata.version('sewar'),'benchmarkFunctionSourceSha256':hashlib.sha256(source.read_bytes()).hexdigest(),'results':rows,'scope':'Nontrivial independent per-scale Gaussian SSIM/CS calibration under matched declared pooling/normalized weights. Not Butteraugli, a certified visual-equivalence claim or wholesale cross-library parity.'}
out=Path(sys.argv[1]);out.parent.mkdir(parents=True,exist_ok=True);out.write_text(json.dumps(report,indent=2)+'\n');print(json.dumps(rows,indent=2))
