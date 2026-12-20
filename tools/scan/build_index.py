"""Regenera scan/proj.bin, scan/db.bin y scan/idx.bin a partir de las imágenes del catálogo.
Uso: python3 tools/scan/build_index.py CARPETA_IMAGENES   (PNG por carta, nombre = id con caracteres raros cambiados por _)
"""
import json, os, sys, numpy as np, cv2
sys.path.insert(0, os.path.dirname(__file__)); from desc import describe
root = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
imgs = sys.argv[1]
cat = json.load(open(os.path.join(root, 'catalog.json')))
safe = lambda cid: ''.join(ch if ch.isalnum() or ch in '_-.' else '_' for ch in cid)
pos, F = [], []
for i, c in enumerate(cat['cards']):
    p = os.path.join(imgs, safe(c[0]) + '.png')
    im = cv2.imread(p, cv2.IMREAD_COLOR) if os.path.exists(p) else None
    if im is None: continue
    pos.append(i); F.append(describe(cv2.resize(im, (245, 342), interpolation=cv2.INTER_AREA)))
F = np.array(F, np.float32); mu = F.mean(0)
_, _, Vt = np.linalg.svd(F[::3] - mu, full_matrices=False); P = Vt[:128].T.astype(np.float32)
G = (F - mu) @ P; G /= np.linalg.norm(G, axis=1, keepdims=True)
out = os.path.join(root, 'scan'); os.makedirs(out, exist_ok=True)
np.concatenate([mu, P.ravel()]).astype('<f4').tofile(os.path.join(out, 'proj.bin'))
np.clip(np.round(G * 127), -127, 127).astype(np.int8).tofile(os.path.join(out, 'db.bin'))
np.array(pos, '<u2').tofile(os.path.join(out, 'idx.bin'))
print(len(pos), 'cartas indexadas')
