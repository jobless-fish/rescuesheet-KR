"""PDF 한 쪽을 화면으로 그린다. MuPDF가 색 정보를 읽지 못한 쪽은 poppler(pdftoppm)로 그린다."""
import os, re, subprocess, tempfile
import cv2, numpy as np, pymupdf

BAD = re.compile('stitching function') # 이 오류가 나면 칠한 면이 통째로 빠진다(예: BYD SEALION 7의 고전압 배터리)
def shot(doc, p, zx, zy=None):
    """RGB 배열을 돌려준다."""
    pymupdf.TOOLS.reset_mupdf_warnings(); x = p.get_pixmap(matrix=pymupdf.Matrix(zx, zy or zx), alpha=False)
    if not BAD.search(pymupdf.TOOLS.mupdf_warnings()): return np.frombuffer(x.samples, np.uint8).reshape(x.height, x.stride)[:, :x.width * 3].reshape(x.height, x.width, 3)
    with tempfile.TemporaryDirectory() as t:
        doc.save(t + '/a.pdf'); n = str(p.number + 1)
        subprocess.run(['pdftoppm', '-cropbox', '-f', n, '-l', n, '-scale-to-x', str(x.width), '-scale-to-y', str(x.height), '-singlefile', '-png', t + '/a.pdf', t + '/b'], check=True, capture_output=True)
        return cv2.imread(t + '/b.png', 1)[:, :, ::-1].copy()
