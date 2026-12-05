import sys, numpy as np
# Usage: python3 tools/duotone.py in.jpeg out.webp preview.png [cx cy rx ry]
# Optional oval (pixels in the 900x1200 output) keeps true colour around the subject.
from PIL import Image, ImageFilter
src, out, prev = sys.argv[1:4]
im = Image.open(src).convert('RGB').resize((900,1200), Image.LANCZOS)
a = np.asarray(im).astype(np.float32)/255
lum = 0.299*a[...,0]+0.587*a[...,1]+0.114*a[...,2]
# lift contrast a bit so the subject reads against the pale sky
lum = np.clip((lum-0.08)/0.9, 0, 1)**1.1
stops = np.array([[0.0,(58,28,24)],[0.35,(122,64,48)],[0.65,(201,143,112)],[1.0,(245,228,204)]],dtype=object)
pos = np.array([s[0] for s in stops],dtype=np.float32); cols = np.array([s[1] for s in stops],dtype=np.float32)/255
duo = np.stack([np.interp(lum,pos,cols[:,c]) for c in range(3)],-1)
# keep a whisper of the real colour (garland, sari)
bg_rgb = duo*0.82 + a*0.18
# oval of true colour around the subject (gently warmed so it sits in the palette)
H,W = lum.shape; yy,xx = np.mgrid[0:H,0:W].astype(np.float32)
cx,cy,rx,ry = [float(v) for v in (sys.argv[4:8] if len(sys.argv)>=8 else (0.52*W,0.73*H,0.29*W,0.36*H))]
od = np.sqrt(((xx-cx)/rx)**2 + ((yy-cy)/ry)**2)
t = np.clip((1.12-od)/0.3,0,1); oval = (t*t*(3-2*t))[...,None]
warm = np.clip(a*np.array([1.04,1.0,0.92]),0,1)
out_rgb = warm*oval + bg_rgb*(1-oval)
# fine grain
rng = np.random.default_rng(7); out_rgb += (rng.normal(0,0.018,lum.shape))[...,None]
out_rgb = np.clip(out_rgb,0,1)
# feathered mask: soft at top & sides, longer fade at the bottom
h,w = lum.shape; y,x = np.mgrid[0:h,0:w].astype(np.float32)
def ss(t): t=np.clip(t,0,1); return t*t*(3-2*t)
fx = ss(x/(w*0.16)) * ss((w-x)/(w*0.16))
fy = ss((y-h*0.04)/(h*0.40)) * ss((h-y)/(h*0.14))
mask = fx*fy
alpha = Image.fromarray((mask*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(6))
rgba = Image.fromarray((out_rgb*255).astype(np.uint8)).convert('RGBA'); rgba.putalpha(alpha)
rgba.save(out, 'WEBP', quality=82, method=6)
# preview on the section background
bg = np.zeros((h+200,w+300,3),np.float32); g=np.linspace(0,1,h+200)[:,None]
c0=np.array([241,220,192]);c1=np.array([236,199,166]);c2=np.array([217,165,143])
bg[:]=(np.where(g<0.5, c0+(c1-c0)*(g/0.5)[...,None][:,0], c1+(c2-c1)*((g-0.5)/0.5)[...,None][:,0]))[:,None,:]
B=Image.fromarray(bg.astype(np.uint8)); B.paste(rgba,(150,100),rgba); B.save(prev)
