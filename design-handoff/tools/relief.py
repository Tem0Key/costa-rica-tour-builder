import json,math,numpy as np,cairosvg,io,sys
from PIL import Image
from scipy.ndimage import distance_transform_edt,gaussian_filter
a=json.load(open('adm0.geojson'));g=json.load(open('geo.json'));lon0,lat1,k,s,ox,oy=g['proj']
S=1.5;Wd,Ht=1500,1200
P=lambda la,lo:(((lo-lon0)*k*s+ox)*S,((lat1-la)*s+oy)*S)
Pm=lambda la,lo:((lo-lon0)*k*s+ox,(lat1-la)*s+oy)
cr=[f for f in a['features'] if f['properties'].get('ADM0_A3')=='CRI'][0]['geometry']['coordinates'][0][0]
nb=[Pm(c[1],c[0]) for c in cr if c[1]>10.65 and -85.62<c[0]<-83.7]
import numpy as _n
i0=min(range(len(cr)),key=lambda j:(cr[j][0]+82.571)**2+(cr[j][1]-9.538)**2)
i1=min(range(i0,len(cr)),key=lambda j:cr[j][1])
pb=[Pm(c[1],c[0]) for c in cr[i0:i1+1]]
nb.sort(key=lambda p:p[0])
ext='M'+' L'.join(f'{x:.1f},{y:.1f}' for x,y in nb)+f' L{nb[-1][0]:.0f},-50 L{nb[0][0]:.0f},-50Z '
ext+='M'+' L'.join(f'{x:.1f},{y:.1f}' for x,y in pb)+f' L1100,{pb[-1][1]:.0f} L1100,{pb[0][1]:.0f}Z'
def rast(d):
    svg=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 800" width="{Wd}" height="{Ht}"><path d="{d}" fill="#fff"/></svg>'
    return np.array(Image.open(io.BytesIO(cairosvg.svg2png(bytestring=svg.encode()))).convert('RGBA'))[:,:,3]/255.
m=rast(g['land']);mx=np.maximum(m,rast(ext))
yy,xx=np.mgrid[0:Ht,0:Wd].astype(np.float32)
H=np.zeros((Ht,Wd),np.float32)
def seg_dist(ax,ay,bx,by):
    dx,dy=bx-ax,by-ay;t=np.clip(((xx-ax)*dx+(yy-ay)*dy)/(dx*dx+dy*dy),0,1)
    return np.hypot(xx-(ax+t*dx),yy-(ay+t*dy))
def ridge(pts,h,w):
    q=[P(*p) for p in pts];d=np.full((Ht,Wd),1e9,np.float32)
    for a_,b_ in zip(q,q[1:]): d=np.minimum(d,seg_dist(*a_,*b_))
    np.maximum(H,h*np.exp(-(d/(w*S))**2),out=H)
ridge([(11.05,-85.6),(10.83,-85.32),(10.67,-85.01),(10.5,-84.85)],.32,24)
ridge([(10.5,-84.85),(10.3,-84.75),(10.2,-84.45)],.3,22)
ridge([(10.25,-84.35),(10.15,-84.1),(10.0,-83.85),(9.95,-83.65)],.5,28)
ridge([(9.85,-83.65),(9.6,-83.6),(9.48,-83.49),(9.3,-83.2),(9.1,-82.95),(8.9,-82.75)],.85,46)
ridge([(9.6,-84.0),(9.3,-83.7),(9.0,-83.3),(8.75,-83.05)],.26,26)
ridge([(10.15,-85.55),(9.9,-85.3),(9.75,-85.15)],.17,24)
ridge([(8.65,-83.7),(8.5,-83.5)],.17,20)
ridge([(9.95,-84.5),(9.75,-84.3)],.24,20)
for la,lo,h,w in [(11.0,-85.47,.35,9),(10.83,-85.32,.4,10),(10.75,-85.15,.4,10),(10.67,-85.01,.35,8),(10.463,-84.703,.5,7),(10.20,-84.23,.5,11),(10.135,-84.10,.5,11),(9.979,-83.852,.6,13),(10.025,-83.767,.55,11),(9.484,-83.489,.5,14)]:
    x,y=P(la,lo);r=np.hypot(xx-x,yy-y)/(w*S);np.maximum(H,H+h*np.exp(-r**1.4)*(1-.25*np.exp(-(r*6)**2)),out=H)
x,y=P(9.93,-84.1);H*=1-.45*np.exp(-(np.hypot(xx-x,yy-y)/(30*S))**2)
rng=np.random.default_rng(3);N=np.zeros_like(H)
for o,amp in [(10,1),(20,.6),(40,.35),(80,.2),(160,.1)]:
    r=rng.random((int(Ht/Wd*o)+3,o+3)).astype(np.float32)
    N+=amp*np.array(Image.fromarray(r).resize((Wd,Ht),Image.BICUBIC))
N=(N-N.mean())/N.std()
H=np.clip(H,0,None);H=H*(1+.22*N)
dist=distance_transform_edt(mx>0.5)
H=H*np.clip(dist/(6*S),0,1)+np.clip(dist/(90*S),0,1)*.02+.004*N
H=gaussian_filter(H,1.2)
np.save('H.npy',H*m)
gy,gx=np.gradient(H*130)
L=np.array([-1,-1,1.3]);L/=np.linalg.norm(L)
nz=1/np.sqrt(gx**2+gy**2+1)
sh=(-gx*L[0]-gy*L[1]+L[2])*nz-L[2]
sh=np.tanh(sh*2.2)
dark=np.clip(-sh,0,1);light=np.clip(sh,0,1)
A=np.zeros((Ht,Wd,4),np.uint8)
isd=dark>light
A[...,0]=np.where(isd,28,255);A[...,1]=np.where(isd,36,252);A[...,2]=np.where(isd,30,240)
A[...,3]=(np.clip(np.where(isd,dark*190,light*150),0,190)*m).astype(np.uint8)
Image.fromarray(A).save('relief.png')
b=Image.new('RGBA',(Wd,Ht),(159,207,130,255));b.alpha_composite(Image.fromarray(A));b.convert('RGB').resize((1000,800)).save('rcheck.png')
