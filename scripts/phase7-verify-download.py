"""Independently verify actual lab ZIP download, then extract into a new directory.
Usage: QA_PYTHON scripts/phase7-verify-download.py ZIP CORPUS DESTINATION
Rejects unrecorded/missing entries, path traversal and any byte/hash mismatch.
"""
from pathlib import Path
from PIL import Image,ImageOps
import json,hashlib,zipfile,sys
archive,corpus,dest=map(Path,sys.argv[1:4]);allow_legacy='--allow-legacy-id-repair' in sys.argv[4:]
if dest.exists():raise ValueError('Use a new empty destination')
m=json.loads((corpus/'manifest.json').read_text());fixtures={r['file']:r for r in m['fixtures']};rows=[]
def sha(b):return hashlib.sha256(b).hexdigest()
with zipfile.ZipFile(archive) as z:
 if z.testzip() is not None:raise ValueError('ZIP CRC failure')
 names=z.namelist()
 if len(names)!=len(set(names)):raise ValueError('Duplicate ZIP names')
 report=json.loads(z.read('results.json'))
 downloaded_manifest=z.read('fixture-manifest.json');legacy_id_repair=False
 if downloaded_manifest!=(corpus/'manifest.json').read_bytes():
  if not allow_legacy:raise ValueError('Downloaded source manifest differs; legacy ID-only normalization must be explicit')
  normalized=json.loads(downloaded_manifest)
  for f in normalized['fixtures']:f['id']=fixtures[f['file']]['id']
  if normalized!=m:raise ValueError('Legacy source manifest differs in more than fixture IDs')
  legacy_id_repair=True
 allowed={'results.json','fixture-manifest.json'}|{r['outputFile'] for r in report['cases']}
 if set(names)!=allowed:raise ValueError('Missing or unrecorded ZIP entries')
 for r in report['cases']:
  name=r['outputFile']
  if Path(name).name!=name:raise ValueError('Unsafe output path')
  f=fixtures[r['inputFile']];b=z.read(name);inp=(corpus/'inputs'/r['inputFile']).read_bytes()
  if sha(inp)!=f['sha256'] or len(inp)!=f['bytes']:raise ValueError('Immutable source mismatch')
  if len(b)!=r['outputBytes'] or len(b)!=r['blobSize'] or sha(b)!=r['outputSha256']:raise ValueError('Downloaded output does not match Blob receipt')
  if r['inspection'].get('inputBytes',len(inp))!=len(inp) or r['inspection'].get('outputBytes',len(b))!=len(b):raise ValueError('Inspection byte counts differ from source/download')
  if r.get('outputMimeType') and r['outputMimeType']!={'jpeg':'image/jpeg','png':'image/png','webp':'image/webp'}[r['inspection']['outputFormat']]:raise ValueError('Blob MIME type does not match output format')
  if r['inputSha256']!=f['sha256'] or r['inputAfterSha256']!=f['sha256'] or r['fileSize']!=f['bytes']:raise ValueError('Browser File identity mismatch')
  rows.append({'fixture':r['fixture'],'originalBytes':len(inp),'fileSize':r['fileSize'],'blobSize':r['blobSize'],'downloadedBytes':len(b),'inputSha256':sha(inp),'downloadedSha256':sha(b),'byteParity':True,'inspectionByteCountsRecorded':all(k in r['inspection'] for k in ('inputBytes','outputBytes'))})
 dest.mkdir(parents=True)
 for name in names:(dest/name).write_bytes(z.read(name))
for r in report['cases']:
 with Image.open(dest/r['outputFile']) as im:
  im.load();dims=list(ImageOps.exif_transpose(im).size);fmt=im.format
  if dims!=fixtures[r['inputFile']]['displayDimensions']:raise ValueError('Downloaded output dimensions changed')
  if fmt!=r['inspection']['outputFormat'].upper().replace('JPG','JPEG'):raise ValueError('Downloaded format differs from actual result')
result={'status':'PASSED' if not report['errors'] else 'OUTPUTS_VERIFIED_WITH_RECORDED_PROCESSING_FAILURES','zipSha256':sha(archive.read_bytes()),'zipBytes':archive.stat().st_size,'fixtureManifestSha256':sha((corpus/'manifest.json').read_bytes()),'downloadedManifestSha256':sha(downloaded_manifest),'legacyFixtureIdOnlyRepair':legacy_id_repair,'track':report['track'],'snapshot':report['snapshot'],'outputCount':len(rows),'processingErrors':report['errors'],'method':'Native lab output ZIP download; CRC, exact entry set, source File before/after hashes, output Blob/download size/hash, independent format/dimensions verified. Pixel/alpha/quality measurements separate.','cases':rows}
(dest/'download-verification.json').write_text(json.dumps(result,indent=2)+'\n');print(result['status'],len(rows),'actual downloaded outputs verified')
