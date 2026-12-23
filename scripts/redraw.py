"""해상도가 너무 낮은 그림 시트의 선 그림을 SVG 곡선으로 다시 그려 또렷한 쪽 이미지를 만든다. 사진과 글자 자리는 원본을 쓴다.

사용법: python3 scripts/redraw.py <원본 PDF> <쪽> <문단 자료.json> <출력.webp>   (필요한 것: pip install vtracer, node + playwright)
원본 크기로 줄여 비교한 일치도(SSIM)가 95%에 못 미치면 저장하지 않는다.
"""
import json, os, subprocess, sys, tempfile
import cv2, numpy as np, pymupdf, vtracer
sys.path.insert(0, os.path.dirname(__file__))
from render import prep, ssim
K, OUT = 6, 2600
SHOT = "const {chromium}=require('playwright'),fs=require('fs');(async()=>{const [,,s,o,w,h]=process.argv,b=await chromium.launch(),p=await b.newPage({viewport:{width:+w,height:+h}});await p.setContent('<style>body{margin:0}svg{width:'+w+'px;height:'+h+'px;display:block}</style>'+fs.readFileSync(s,'utf8').replace(/^[^]*?<svg[^>]*?width=\"(\\d+)\"[^>]*?height=\"(\\d+)\"[^>]*>/,'<svg viewBox=\"0 0 $1 $2\">'));await p.screenshot({path:o});await b.close()})()"
src, pg, seg, out = sys.argv[1], int(sys.argv[2]), json.load(open(sys.argv[3])), sys.argv[4]
d = pymupdf.open(src); p = d[pg - 1]; m = max(p.get_images(), key=lambda x: x[2] * x[3]); im = cv2.imdecode(np.frombuffer(d.extract_image(m[0])['image'], np.uint8), 1); h, w = im.shape[:2]; r = w / p.rect.width
keep = np.zeros((h, w), np.uint8)
for s in seg[pg - 1]['s']:
    for a, e, v, z, *_ in s['l']: keep[max(0, int((v - .95 * z) * r) - 1):int((v + .3 * z) * r) + 2, max(0, int(a * r) - 2):int(e * r) + 3] = 1
g = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY); hsv = cv2.cvtColor(im, cv2.COLOR_BGR2HSV)
# 사진: 중간 밝기의 무채색이 빽빽한 큰 덩어리(머리글의 차 사진)
mid = ((g > 40) & (g < 215)).astype(np.float32); dens = cv2.blur(mid, (13, 13)); head = np.zeros((h, w), np.uint8); head[:int(h * .115)] = 1
ph = cv2.dilate(((dens > .45) & (head > 0)).astype(np.uint8), np.ones((25, 25))) & head; keep |= ph
a = cv2.fastNlMeansDenoisingColored(im, None, 4, 8, 3, 9); a[(a.min(2) > 238)] = 255
b = cv2.resize(a, (w * K, h * K), interpolation=cv2.INTER_LANCZOS4).astype(np.float32); s1 = cv2.GaussianBlur(b, (0, 0), K * .42); b = np.clip(s1 + .75 * (s1 - cv2.GaussianBlur(s1, (0, 0), K * .9)), 0, 255).astype(np.uint8); b[b.min(2) > 234] = 255
km = cv2.resize(keep, (w * K, h * K), interpolation=cv2.INTER_NEAREST); b[km > 0] = 255
with tempfile.TemporaryDirectory() as t:
    cv2.imwrite(t + '/a.png', b); vtracer.convert_file(t + '/a.png', t + '/a.svg', vtracer.Config(hierarchical='stacked', mode='spline', filter_speckle=10, color_precision=6, layer_difference=int(os.environ.get('LAYER', 40)), corner_threshold=70, length_threshold=5.0, splice_threshold=45, path_precision=0))
    H = round(OUT * h / w); open(t + '/s.js', 'w').write(SHOT); subprocess.run(['node', t + '/s.js', t + '/a.svg', t + '/b.png', str(OUT), str(H)], check=True); v = cv2.imread(t + '/b.png'); kb = os.path.getsize(t + '/a.svg') // 1024
v[v.min(2) > 246] = 255; big = cv2.resize(im, (OUT, H), interpolation=cv2.INTER_CUBIC); q = cv2.GaussianBlur(cv2.resize(keep * 255, (OUT, H), interpolation=cv2.INTER_NEAREST).astype(np.float32) / 255, (0, 0), 1.2)[..., None]; mx = float(os.environ.get('MIX', 0)); v = v * (1 - mx) + big * mx; v = (v * (1 - q) + big * q).astype(np.uint8) # MIX: 원본을 조금 섞어 옅은 부분을 살린다
s = ssim(prep(im), cv2.resize(v, (w, h), interpolation=cv2.INTER_AREA)); print(os.path.basename(out), f'SVG {kb}KB 일치도 {s:.4f}')
if s >= .95 or 'force' in sys.argv: cv2.imwrite(out, v, [cv2.IMWRITE_WEBP_QUALITY, 80]); print(os.path.getsize(out) // 1024, 'KB')
