from make import *; import sys
def th(e):
    f,yaw,pitch,k=REG[e['id']]; S=Scene(); f(S,1,act(e),e['id'])
    if k.get('crop'): S.pts=[p for p in S.pts if not any(p is q for q in S.crop)]
    render(S,camera(S.pts,yaw,pitch,margin=.05,W=672,H=504),672,504).resize((336,252),Image.LANCZOS).save(os.path.join(HERE,'../../public/oefeningen',e['id']+'-t.webp'),quality=82,method=6)
ids=sys.argv[1:]
with ThreadPoolExecutor(2) as p: list(p.map(th,[e for e in EX if not ids or e["id"] in ids]))
