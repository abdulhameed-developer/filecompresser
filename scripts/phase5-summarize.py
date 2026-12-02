"""Publish sanitized, hash-bound Phase5 evidence; never include private candidate files.
Usage: python scripts/phase5-summarize.py LAB OUTPUT_JSON
Inputs are known generated/licensed corpus and its native competitor downloads.
"""
import json,sys,hashlib
from pathlib import Path
def require_full_coverage(records, expected, name):
 ids=[r['fixture'] for r in records]
 if len(ids)!=len(expected) or len(set(ids))!=len(ids) or set(ids)!=expected:
  raise ValueError(f'{name}: exact unique full corpus coverage required')

if '--self-test' in sys.argv:
 require_full_coverage([{'fixture':'a'},{'fixture':'b'}],{'a','b'},'valid')
 for invalid in [[],[{'fixture':'a'}],[{'fixture':'a'},{'fixture':'a'}],[{'fixture':'a'},{'fixture':'c'}]]:
  try:require_full_coverage(invalid,{'a','b'},'invalid')
  except ValueError:pass
  else:raise AssertionError('Empty, partial, duplicate or foreign fixtures accepted')
 print('Fail-closed empty/partial/duplicate/foreign fixture coverage checks pass');raise SystemExit(0)

lab=Path(sys.argv[1]);out=Path(sys.argv[2]);out.parent.mkdir(parents=True,exist_ok=True)
load=lambda p:json.loads(p.read_text())
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
manifest=load(lab/'corpus/manifest.json');fixture_map={r['id']:r for r in manifest['fixtures']};expected_ids=set(fixture_map)
if len(expected_ids)!=len(manifest['fixtures']):raise ValueError('Duplicate corpus fixture IDs')
qualities={}
for folder in ['jpeg-sweep-quality','photo-priority-quality','webp-sweep-quality','baseline-quality','imagecompressor-quality','tinypng-quality','squoosh-quality','final-quality','final-replay-quality','photo-q80-quality','photo-q82-small-quality','accepted-quality','noise-final-quality']:
 p=lab/folder/'quality.json'
 if p.exists():
  for r in load(p)['results']:qualities[(r['input']['sha256'],r['output']['sha256'])]=r

def rows(folder,provider,one_per_fixture=False):
 p=lab/folder/'results.json'
 if not p.exists():return []
 artifact=load(p)
 if 'errors' not in artifact or artifact['errors']:raise ValueError(f'{provider}: benchmark errors missing or nonempty')
 cases=artifact['cases'];result=[];seen={}
 for c in cases:
  f=fixture_map.get(c['fixture'])
  if not f or c['inputSha256']!=f['sha256'] or c['inputBytes']!=f['bytes']:raise ValueError(f'{provider}: input identity mismatch')
  actual_output=p.parent/c['outputFile']
  if sha(actual_output)!=c['outputSha256'] or actual_output.stat().st_size!=c['outputBytes']:raise ValueError(f'{provider}: output bytes mismatch')
  fingerprint=(c['inputSha256'],c['outputSha256'])
  if one_per_fixture and c['fixture'] in seen:
   if seen[c['fixture']]!=fingerprint:raise ValueError(f'{provider}: ambiguous repeated output')
   continue
  seen[c['fixture']]=fingerprint;q=qualities.get((c['inputSha256'],c['outputSha256']));inspection=c['inspection']
  result.append({'fixture':c['fixture'],'provider':provider,'inputSha256':c['inputSha256'],'inputBytes':c['inputBytes'],'outputSha256':c['outputSha256'],'outputBytes':c['outputBytes'],'reductionPercent':100*(1-c['outputBytes']/c['inputBytes']),'options':c['options'],'outcome':c.get('outcome'),'inspection':inspection,'quality':{'method':'Native-resolution RGB Wang-compatible Gaussian SSIM/PSNR; BT709 encoded-sRGB five-scale MS-SSIM; black/white alpha composites','white':q.get('white'),'black':q.get('black'),'dimensionsPreserved':q.get('dimensionsPreserved'),'alphaExact':q.get('alphaExact'),'pixelsExact':q.get('pixelsExact'),'rawSamplesExact':q.get('rawSamplesExact',q['input']['rawSampleSha256']==q['output']['rawSampleSha256']),'highPrecisionLimit':q.get('qualityLimit'),'input':q['input'],'output':q['output']} if q else {'status':'NOT_YET_MEASURED'},'timingMs':c.get('elapsedMs'),'timingScope':'Exploratory shared-host direct worker trial; not competitor encode timing or causal speed comparison' if provider.startswith('FileCompresser') else 'Provider encode time not isolated; no duration fabricated'})
 return result
baseline=rows('baseline','FileCompresser old Balanced/Lossless',True);after=rows('accepted-default' if (lab/'accepted-default/results.json').exists() else 'final-replay' if (lab/'final-replay/results.json').exists() else 'final-default','FileCompresser automatic',True)
for name,records in [('baseline',baseline),('final',after)]:
 require_full_coverage(records,expected_ids,name)
noise=[] if (lab/'accepted-default/results.json').exists() else rows('noise-final','FileCompresser automatic',True)
if noise:
 if len(noise)!=1 or noise[0]['fixture']!='noise-hq':raise ValueError('Invalid scoped noise replacement')
 after=[r for r in after if r['fixture']!='noise-hq']+noise
if any(r['quality'].get('status')=='NOT_YET_MEASURED' for r in after):raise ValueError('Independent quality required for every final input/output pair')
for r in after:
 q=r['quality'];q['sameFormat']=q['input']['format']==q['output']['format']
 if not q['sameFormat']:raise ValueError('Default comparison contains a format change')
providers={'FileCompresserOld':baseline,'FileCompresserNew':after,'ImageCompressor':rows('imagecompressor-results','ImageCompressor.com default',True),'TinyPNG':rows('tinypng-results','TinyPNG default/no conversion',True),'Squoosh':rows('squoosh-results','Squoosh MozJPEG75/no resize',True)}
photoids=[f['id'] for f in manifest['fixtures'] if f['format']=='JPEG' and f['category'].startswith(('portrait photograph','large portrait','landscape photograph','EXIF orientation','photograph derivative')) and '-q75' not in f['id'] and '-q60' not in f['id']]
new={r['fixture']:r for r in after};competitors={}
for provider in ['ImageCompressor','TinyPNG','Squoosh']:
 for r in providers[provider]:competitors.setdefault(r['fixture'],[]).append(r)
size_tests=[]
for i in photoids:
 if i not in new or i not in competitors:continue
 r=new[i];best=min(competitors[i],key=lambda x:x['outputBytes']);nq=r['quality']['white'];bq=best['quality']['white'];quality_ok=nq['rgbGaussianSsim']>=bq['rgbGaussianSsim']-.01 and nq['lumaMsSsim']>=bq['lumaMsSsim']-.005
 size_tests.append({'fixture':i,'candidateBytes':r['outputBytes'],'smallestMeasuredCompetitorBytes':best['outputBytes'],'provider':best['provider'],'relativeToSmallest':r['outputBytes']/best['outputBytes'],'within15PercentByBytes':r['outputBytes']<=best['outputBytes']*1.15,'newRgbSsim':nq['rgbGaussianSsim'],'competitorRgbSsim':bq['rgbGaussianSsim'],'newLumaMsSsim':nq['lumaMsSsim'],'competitorLumaMsSsim':bq['lumaMsSsim'],'withinDeclaredLabQualityTolerance':quality_ok,'passesLabByteAndQualityCriterion':quality_ok and r['outputBytes']<=best['outputBytes']*1.15,'qualityAcceptance':'Operational laboratory criterion: RGB SSIM loss<=.01 and encoded-luma MS-SSIM loss<=.005 versus smallest measured competitor; human visual review still required. Not psychophysical equivalence.'})
report={'date':'2026-12-02','status':'Measured evidence; final release identity and acceptance are tracked in the Phase5 report','baselineProductionSource':'329f13e81c2574e17b5cb2ea6452e5f14f822a4b','sourceFileSha256':{str(p):sha(p) for p in Path('workers').glob('image-*.mjs')},'corpusManifestSha256':sha(lab/'corpus/manifest.json'),'qualityToolSha256':sha(Path('scripts/phase5-quality.py')),'fixtureCount':len(manifest['fixtures']),'qaToolchain':load(lab/'environment.json') if (lab/'environment.json').exists() else {'status':'NOT_RECORDED'},'fixtures':manifest['fixtures'],'corpusLimitations':manifest['limitations'],'exactUserSample':{'status':'BLOCKED_UNCONFIRMED','reason':'No identified original plus both service outputs. Private local filename candidates are not proof and are excluded from this evidence.'},'providerOutputs':providers,'providerCoverage':{name:{'count':len(rs),'missingFixtureIds':sorted(expected_ids-{r['fixture'] for r in rs}),'qualityCount':sum(r['quality'].get('status')!='NOT_YET_MEASURED' for r in rs)} for name,rs in providers.items()},'compressiblePhotoByteComparison':size_tests,'photoCohortAcceptance':{'sampleCount':len(size_tests),'byteAndDeclaredQualityPassCount':sum(x['passesLabByteAndQualityCriterion'] for x in size_tests),'thresholdChosenDuringInvestigation':True,'populationSuperiorityClaim':False},'photoAcceptanceLimit':'Resolution and source-quality derivatives share two source scenes; this is a narrow corpus, not a universal market-superiority claim. Comparable perceptual quality and human visual review must be assessed separately.','regressions':{'originalDimensionsPreserved':all(r['quality'].get('dimensionsPreserved') is True for r in after),'alphaPreserved':all(r['quality'].get('alphaExact') is True for r in after),'sameFormat':all(r['quality']['sameFormat'] for r in after),'noLargerSameFormatDefaultOutputs':all(r['outputBytes']<=r['inputBytes'] for r in after)},'sourceReplay':load(lab/'accepted-source-binding.json') if (lab/'accepted-source-binding.json').exists() else load(lab/'final-source-replay-proof.json') if (lab/'final-source-replay-proof.json').exists() else None,'metricCalibration':load(lab/'ms-ssim-calibration.json') if (lab/'ms-ssim-calibration.json').exists() else {'status':'NOT_TESTED'},'defaultFaultChecks':load(lab/'actual-default-faults.json') if (lab/'actual-default-faults.json').exists() else {'status':'NOT_TESTED'},'statisticsLimit':'Three cold and three warm controlled client trials support medians, not a reliable p95. Exploratory shared-load timings are not used to claim an engine speedup.'}
quiet=lab/'quiet-client-summary.json'
if quiet.exists():report['controlledClientTiming']=load(quiet)
out.write_text(json.dumps(report,indent=2,allow_nan=False)+'\n');print('Public evidence written',out,'rows',sum(map(len,providers.values())),'photos',len(size_tests))
