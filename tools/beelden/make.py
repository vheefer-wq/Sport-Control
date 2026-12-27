import sys,json,os
from concurrent.futures import ThreadPoolExecutor
from poses import *
EX=json.load(open('ex.json'))
def act(e):
    a={}
    for m in e['secondary']: a[m]=.5
    a[e['primary']]=1; return a
def scenes(e):
    f,yaw,pitch,k=REG[e['id']]; r=[]
    for t in (0,1): S=Scene(); np.seterr(all='raise'); f(S,t,act(e),e['id']); r.append(S)
    if k.get('crop'):
        for S in r: S.pts=[p for p in S.pts if not any(p is q for q in S.crop)]
    return r,camera(r[0].pts+r[1].pts,yaw,pitch,margin=k.get('margin',.07))
def make(e,W,H,ts=(0,1)):
    try: ss,cam=scenes(e)
    except Exception as x: return e['id']+': '+repr(x)+str(x.__traceback__.tb_next and x.__traceback__.tb_next.tb_lineno)
    for t in ts: render(ss[t],cam,W,H).save(os.path.join(HERE,'../../public/oefeningen',f"{e['id']}-{t}.webp"),quality=80,method=6)
if __name__=='__main__':
    W=int(sys.argv[1]); ids=sys.argv[2:]; todo=[e for e in EX if not ids or e['id'] in ids]
    miss=[e['id'] for e in EX if e['id'] not in REG]; miss and print('mist',miss)
    with ThreadPoolExecutor(2) as p:
        for r in p.map(lambda e: make(e,W,W*3//4),todo): r and print(r)
