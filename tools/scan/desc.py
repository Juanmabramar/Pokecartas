import numpy as np
ART=(0.08,0.11,0.92,0.53)
def srgb2lab(rgb):  # rgb float 0..255, shape (...,3)
    c=rgb/255.0; c=np.where(c<=0.04045,c/12.92,((c+0.055)/1.055)**2.4)
    X=(c[...,0]*0.4124+c[...,1]*0.3576+c[...,2]*0.1805)/0.95047
    Y=(c[...,0]*0.2126+c[...,1]*0.7152+c[...,2]*0.0722)
    Z=(c[...,0]*0.0193+c[...,1]*0.1192+c[...,2]*0.9505)/1.08883
    f=lambda t: np.where(t>0.008856,np.cbrt(t),7.787*t+16/116)
    fx,fy,fz=f(X),f(Y),f(Z)
    return np.stack([116*fy-16,500*(fx-fy),200*(fy-fz)],-1)
def cells(rgb,box,gw,gh):
    H,W=rgb.shape[:2]; I=np.zeros((H+1,W+1,3)); I[1:,1:]=rgb.cumsum(0).cumsum(1)
    x0,y0,x1,y1=box; out=np.zeros((gh,gw,3))
    for j in range(gh):
        ya=int(round(H*(y0+(y1-y0)*j/gh)));yb=max(ya+1,int(round(H*(y0+(y1-y0)*(j+1)/gh))))
        for i in range(gw):
            xa=int(round(W*(x0+(x1-x0)*i/gw)));xb=max(xa+1,int(round(W*(x0+(x1-x0)*(i+1)/gw))))
            s=I[yb,xb]-I[ya,xb]-I[yb,xa]+I[ya,xa]; out[j,i]=s/((yb-ya)*(xb-xa))
    return out
def norm(v): v=v-v.mean(); return v/(np.linalg.norm(v)+1e-6)
def part(rgb,box,gw,gh):
    L=srgb2lab(cells(rgb,box,gw,gh)).reshape(-1,3)
    return np.concatenate([norm(L[:,0]),0.7*norm(L[:,1]),0.7*norm(L[:,2])])
def describe_rgb(rgb):  # rgb float HxWx3 (R,G,B)
    f=np.concatenate([part(rgb,ART,20,12),0.6*part(rgb,(0,0,1,1),10,14)])
    return f/np.linalg.norm(f)
def describe(bgr):  # uint8 BGR (OpenCV)
    return describe_rgb(bgr[...,::-1].astype(np.float64))
