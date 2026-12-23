"""그림(사진·도면·스캔)에 그려진 외국어의 자리와 번역을 문단 자료에 넣는다. hidden.py 다음에 돌린다.
python3 scripts/picture.py <문단 폴더>           sources/picture-text.json → 문단 자료
python3 scripts/picture.py <문단 폴더> save      문단 자료 → sources/picture-text.json
자료: {문서: {쪽: {"s": [[번역, 크기, 색, 굵게, [가로, 세로 방향], 맞춤, 읽은 글, [[왼쪽, 오른쪽, 기준선, 크기]…]]…], "h": [이 번역으로 갈음해 숨길 글자 문단의 [첫머리, 왼쪽, 기준선]…]}}} (단위 pt)"""
import sys,json,glob,os
F=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../sources/picture-text.json')
def save(d):
    d=d.rstrip('/')
    G=sorted(glob.glob(d+'/*.json'));o={n:v for n,v in (json.load(open(F)) if os.path.exists(F) else {}).items() if f'{d}/{n}.json' not in G} # 폴더마다 따로 저장한다. 다른 폴더의 자료는 그대로 둔다
    for f in G:
        n=os.path.basename(f)[:-5]
        for i,p in enumerate(json.load(open(f)),1):
            s=[[s['k'],s['z'],s['c'],s['b'],s['d'],s.get('al'),s['t'],[l[:4] for l in s['l']]] for s in p['s'] if s.get('o') and s.get('k') and not s.get('h')]
            h=[[s['t'][:24],s['l'][0][0],s['l'][0][2]] for s in p['s'] if s.get('h') and not s.get('o')] if s else []
            if s: o.setdefault(n,{})[str(i)]={'s':s,**({'h':h} if h else {})}
    with open(F,'w') as w: w.write('{\n'+',\n'.join(f'{json.dumps(n)}:{json.dumps(v,ensure_ascii=False,separators=(",",":"))}' for n,v in sorted(o.items()))+'\n}\n')
    print('문서',len(o),'문단',sum(len(p['s']) for v in o.values() for p in v.values()))
def load(d):
    k=0
    for n,Q in json.load(open(F)).items():
        f=f'{d}/{n}.json'
        if not os.path.exists(f): continue
        P=json.load(open(f))
        for i,q in Q.items():
            p=P[int(i)-1];p['s']=[s for s in p['s'] if not s.get('o')]
            for t,x,y in q.get('h',[]):
                for s in p['s']:
                    if s['t'][:24]==t and abs(s['l'][0][0]-x)<1 and abs(s['l'][0][2]-y)<1: s['h']=1
            for t,z,c,b,v,al,r,L in q['s']: p['s'].append({'t':r,'k':t,'z':z,'c':c,'b':b,'d':v,'o':2,'l':[[*l,''] for l in L],**({'al':al} if al else {})});k+=1
        json.dump(P,open(f,'w'),ensure_ascii=False,separators=(',',':'))
    print('넣은 문단',k)
if __name__=='__main__': (save if sys.argv[2:]==['save'] else load)(sys.argv[1])
