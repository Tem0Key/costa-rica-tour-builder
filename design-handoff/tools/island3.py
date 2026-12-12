import json,math,numpy as np,cv2,io,cairosvg
from PIL import Image
from scipy.ndimage import distance_transform_edt,gaussian_filter
g=json.load(open('geo.json'));lon0,lat1,k0,s0,ox0,oy0=g['proj']
tf=json.load(open('island_tf.json'));SC,OX,OY,TY,HKd=tf['SC'],tf['OX'],tf['OY'],tf['TY'],tf['HK']
MS=3.0                                   # map raster scale
H0=np.load('H.npy').astype(np.float32)   # at 1.5
Wd,Ht=int(1000*MS),int(800*MS)
H=cv2.resize(H0,(Wd,Ht),interpolation=cv2.INTER_CUBIC);H=gaussian_filter(H,2.0)
def rast(d,w,h):
    svg=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 800" width="{w}" height="{h}"><path d="{d}" fill="#fff"/></svg>'
    return np.array(Image.open(io.BytesIO(cairosvg.svg2png(bytestring=svg.encode()))).convert('RGBA'))[:,:,3]/255.
m=rast(g['land'],Wd,Ht).astype(np.float32)
H*=np.clip(m*1.0,0,1)
_de=distance_transform_edt(m>.5)/MS
H*=np.clip(_de/22,0,1)**.8
Hn=np.clip(H/np.percentile(H[m>.5],99.7),0,1.25)
def fnoise(shape,octs,seed):
    r=np.random.default_rng(seed);N=np.zeros(shape,np.float32)
    for o,a in octs:
        z=r.random((max(2,int(shape[0]/o)),max(2,int(shape[1]/o)))).astype(np.float32)
        N+=a*cv2.resize(z,(shape[1],shape[0]),interpolation=cv2.INTER_CUBIC)
    return (N-N.mean())/N.std()
n1=fnoise((Ht,Wd),[(400,1),(160,.6),(60,.35)],1)
n3=gaussian_filter(fnoise((Ht,Wd),[(18,1),(9,.5)],3),1.5)    # canopy clumps, soft
lerp=lambda a,b,t:a+(b-a)*t[...,None]
moss1=np.array([120,156,66],np.float32);moss2=np.array([66,110,48],np.float32)
forest=np.array([40,82,42],np.float32);rock=np.array([118,108,92],np.float32);peak=np.array([158,154,146],np.float32)
dry=np.array([164,160,86],np.float32)
yy,xx=np.mgrid[0:Ht,0:Wd].astype(np.float32)
C=lerp(moss2,moss1,np.clip(.5+.22*n1,0,1))
nw=np.clip(1-((xx/Wd)*1.4+(yy/Ht)*.9),0,1)
C=lerp(C,dry,np.clip(nw*.7+.08*n1,0,.6))
C=lerp(C,forest,np.clip((Hn-.12)*3,0,1)*.8)
C=lerp(C,rock,np.clip((Hn-.6)*2.2+.15*n1,0,1)*.85)
C=lerp(C,peak,np.clip((Hn-.9)*3,0,1))
C*=(1+.07*n3)[...,None]
# beaches: turquoise shallows -> white surf -> sand
def P(la,lo):return (((lo-lon0)*k0*s0+ox0)*MS,((lat1-la)*s0+oy0)*MS)
beach=[[(10.62,-85.70),(10.45,-85.80),(10.30,-85.84),(10.10,-85.73),(9.95,-85.62),(9.85,-85.45),(9.66,-85.20)],
 [(9.62,-84.64),(9.50,-84.40),(9.39,-84.15),(9.25,-83.87),(9.13,-83.74)],[(8.62,-83.72),(8.50,-83.62)],
 [(10.92,-83.68),(10.70,-83.55),(10.50,-83.48),(10.25,-83.33),(10.05,-83.10)],[(9.85,-82.95),(9.74,-82.84),(9.66,-82.75),(9.60,-82.62)]]
Z=np.zeros((Ht,Wd),np.uint8)
for ln in beach:
    q=np.array([P(*p) for p in ln],np.int32);cv2.polylines(Z,[q],False,255,int(34*MS))
Zs=gaussian_filter((Z>0).astype(np.float32),6*MS)
Zs=np.clip(Zs*1.8,0,1)
dist=distance_transform_edt(m>.5)/MS          # in map units
sm=lambda a,b,x:np.clip((x-a)/(b-a),0,1)
water=(1-sm(2.2,3.0,dist))*Zs
surf=(sm(2.0,2.8,dist)*(1-sm(3.6,4.6,dist)))*Zs
sandm=(sm(3.4,4.2,dist)*(1-sm(8.5,11.5,dist)))*Zs
sand=np.array([236,218,172],np.float32)*(1+.03*n3)[...,None]
C=lerp(C,sand,sandm)
C=lerp(C,np.array([252,252,246],np.float32),surf*.95)
C=lerp(C,lerp(np.array([70,190,196],np.float32),np.array([140,222,214],np.float32),sm(0,2.6,dist)),water)
flat=np.clip(sandm+surf+water,0,1)
# hillshade (smooth)
gy,gx=np.gradient(gaussian_filter(Hn,2.0)*160/MS*1.5)
L=np.array([-1,-1.2,1.1]);L/=np.linalg.norm(L)
nz=1/np.sqrt(gx**2+gy**2+1);sh=(-gx*L[0]-gy*L[1]+L[2])*nz
shade=np.clip(sh/L[2],0.3,1.5)
shade=shade*(1-flat)+1*flat
C=np.clip(C*(.38+.62*shade)[...,None],0,255)
Hn=Hn*(1-flat)
np.save("Hn2.npy",Hn.astype(np.float32))
# ---- screen raster, supersampled
F=3.0;DW,DH=1080,900;W2,H2=int(DW*F),int(DH*F)
a=SC*F/MS
M=np.float32([[a,0,(OX-95*SC)*F],[0,TY*a,OY*F]])
warp=lambda z:cv2.warpAffine(z,M,(W2,H2),flags=cv2.INTER_LINEAR,borderMode=cv2.BORDER_CONSTANT,borderValue=0)
Cf=warp(C.astype(np.float32));Hf=warp(Hn.astype(np.float32));mf=warp(m)
HK=HKd*F
out=np.zeros((H2,W2,3),np.float32);alpha=np.zeros((H2,W2),np.float32);srcr=np.full((H2,W2),-9999,np.int32)
ymin=np.full(W2,H2,np.int32);cols=np.arange(W2)
for r in range(H2-1,-1,-1):
    on=mf[r]>.5
    y=np.clip((r-Hf[r]*HK).astype(np.int32),0,H2-1)
    span=np.where(on,ymin-y,0);mx=int(span.max())
    for d in range(mx):
        sel=span>d;yy_=ymin[sel]-1-d
        out[yy_,cols[sel]]=Cf[r,sel];alpha[yy_,cols[sel]]=1;srcr[yy_,cols[sel]]=r
    ymin=np.minimum(ymin,y)

# ================= vegetation =================
rng=np.random.default_rng(42)
shadeM=shade                      # map raster hillshade
nwM=nw
sp=3.6                             # map units between candidates
gx_,gy_=np.meshgrid(np.arange(0,1000,sp),np.arange(0,800,sp))
cx_=(gx_+rng.uniform(-.5,.5,gx_.shape)*sp).ravel();cy_=(gy_+rng.uniform(-.5,.5,gy_.shape)*sp).ravel()
ix=np.clip((cx_*MS).astype(int),0,Wd-1);iy=np.clip((cy_*MS).astype(int),0,Ht-1)
inland=(m[iy,ix]>.5)&(dist[iy,ix]>1.5)
cx_,cy_,ix,iy=cx_[inland],cy_[inland],ix[inland],iy[inland]
h_=Hn[iy,ix];dry_=np.clip(nwM[iy,ix]+.22*n1[iy,ix]*np.clip(nwM[iy,ix]*3-.3,0,1),0,1);beachy=(sandm[iy,ix]+surf[iy,ix]+water[iy,ix])>.15
# Central Valley city
sjx,sjy=P(9.933,-84.08);sjx/=MS;sjy/=MS
dcity=np.hypot(cx_-sjx,(cy_-sjy))
city=(dcity<13+5*rng.random(len(cx_)))&(rng.random(len(cx_))<.75)
dens=np.where(dry_>.35,.42,.97)
dens=np.where(h_>.55,dens*.7,dens);dens=np.where(h_>.72,.22,dens);dens=np.where(h_>.84,0,dens)
keep=(rng.random(len(cx_))<dens)&~beachy
pal_m=beachy&(rng.random(len(cx_))<.0)
def to_scr(mx,my,h):
    X=((mx-95)*SC+OX)*F;Yf=(my*TY*SC+OY)*F
    return X,Yf-h*HK,Yf
canvas=np.clip(out,0,255).astype(np.uint8).copy()
shadowL=np.zeros((H2,W2),np.uint8)
items=[]
def vis(X,Y,Yf):
    xi,yi=int(X),int(Y)
    if not(0<=xi<W2 and 0<=yi<H2):return False
    return abs(srcr[yi,xi]-Yf)<5*F
for k in np.nonzero(keep|city)[0]:
    X,Y,Yf=to_scr(cx_[k],cy_[k],h_[k])
    if not vis(X,Y,Yf):continue
    sh=float(np.clip(shadeM[iy[k],ix[k]],.45,1.35))
    if city[k] and h_[k]<.5:
        items.append((Yf,'house',X,Y,sh,k));continue
    items.append((Yf,'tree',X,Y,sh,k))
# palms along beach band
pb=np.nonzero((sandm>.5)|((dist>11)&(dist<14)&(Zs>.5)))
sel=rng.choice(len(pb[0]),size=min(900,len(pb[0])),replace=False)
for j in sel:
    my,mx=pb[0][j]/MS,pb[1][j]/MS
    if dist[pb[0][j],pb[1][j]]<6.5:continue
    X,Y,Yf=to_scr(mx,my,Hn[pb[0][j],pb[1][j]])
    if vis(X,Y,Yf):items.append((Yf,'palm',X,Y,1.0,-1))
items.sort(key=lambda t:t[0])
greens=[(46,92,40),(38,80,36),(58,104,44),(70,112,48),(32,70,40),(52,98,52)]
cloud=[(30,66,46),(36,74,52),(44,82,56)]
dryc=[(118,124,62),(104,112,58),(132,128,70),(92,104,54)]
bloom=[(232,196,70),(226,150,176),(240,214,90),(214,120,160)]
for Yf,kind,X,Y,sh,k in items:
    if kind=='tree':
        r=(2.1+1.2*rng.random())*F
        if k>=0 and dry_[k]>.35: c=dryc[rng.integers(4)]; 
        elif k>=0 and h_[k]>.42: c=cloud[rng.integers(3)]
        else: c=greens[rng.integers(6)]
        if k>=0 and dry_[k]>.35 and rng.random()<.05: c=bloom[rng.integers(4)]
        cv2.ellipse(shadowL,(int(X+.7*r),int(Y+.35*r)),(int(r*1.1),int(r*.6)),0,0,360,255,-1,cv2.LINE_AA)
        items_c=(c,r,X,Y,sh)
    elif kind=='palm':
        cv2.ellipse(shadowL,(int(X+5),int(Y+2)),(7,3),0,0,360,200,-1,cv2.LINE_AA)
shadowL=cv2.GaussianBlur(shadowL,(0,0),1.5*F/3)
canvas=(canvas.astype(np.float32)*(1-.38*shadowL[...,None]/255)).astype(np.uint8)
mul=lambda c,f:tuple(int(np.clip(v*f,0,255)) for v in c)
rng2=np.random.default_rng(42)
for Yf,kind,X,Y,sh,k in items:
    if kind=='tree':
        r=(2.1+1.2*rng2.random())*F
        if k>=0 and dry_[k]>.35: c=dryc[rng2.integers(4)]
        elif k>=0 and h_[k]>.42: c=cloud[rng2.integers(3)]
        else: c=greens[rng2.integers(6)]
        if k>=0 and dry_[k]>.35 and rng2.random()<.05: c=bloom[rng2.integers(4)]
        f=.12+.88*sh**1.35
        cy=Y-.7*r
        cv2.circle(canvas,(int(X+.15*r),int(cy+.2*r)),int(r),mul(c,.62*f),-1,cv2.LINE_AA)
        cv2.circle(canvas,(int(X-.06*r),int(cy-.04*r)),int(r*.82),mul(c,1.0*f),-1,cv2.LINE_AA)
        cv2.circle(canvas,(int(X-.3*r),int(cy-.3*r)),max(1,int(r*.42)),mul(c,1.28*f),-1,cv2.LINE_AA)
    elif kind=='house':
        w_=int((1.1+.9*rng2.random())*F);hh=int((.9+.7*rng2.random())*F)
        roof=[(206,198,184),(186,112,84),(222,216,204),(170,160,148)][rng2.integers(4)]
        cv2.rectangle(canvas,(int(X),int(Y-hh)),(int(X+w_),int(Y)),mul(roof,.75),-1)
        cv2.rectangle(canvas,(int(X),int(Y-hh)),(int(X+w_),int(Y-hh*.55)),roof,-1)
    else:
        th=int(7*F/3*2.2);bx,by=int(X),int(Y)
        tx,ty=bx+int(1.2*F/3*2),by-th
        cv2.line(canvas,(bx,by),(tx,ty),(122,96,66),max(1,int(F*.45)),cv2.LINE_AA)
        for ang in np.linspace(0,2*np.pi,7)[:-1]+rng2.random():
            ex=int(tx+np.cos(ang)*6*F/3*1.6);ey=int(ty+np.sin(ang)*3.2*F/3*1.6+2)
            cv2.line(canvas,(tx,ty),(ex,ey),(54,104,42),max(1,int(F*.55)),cv2.LINE_AA)
out=canvas.astype(np.float32)
top=alpha
# ---- soft earthy underside
land=mf>.5
dt=distance_transform_edt(land)
dts=gaussian_filter(dt,10*F/3)
gyd,gxd=np.gradient(dts)
maxdt=dt.max()
lowN=gaussian_filter(fnoise((H2,W2),[(260,1),(120,.5)],5),4)
midN=gaussian_filter(fnoise((H2,W2),[(40,1),(20,.5)],8),2)
D=int(150*F)
body=np.zeros((H2,W2,3),np.float32);ba=np.zeros((H2,W2),np.float32)
moss=np.array([78,112,52],np.float32);soil=np.array([126,98,70],np.float32);deep=np.array([86,70,56],np.float32)
for d in range(D,0,-1):
    t=d/D
    r=maxdt*(t**1.7)*1.02*(1+.10*lowN)
    msk=land&(dt>r)
    if not msk.any():continue
    ys,xs=np.nonzero(msk);yd=ys+d;ok=yd<H2;ys,xs,yd=ys[ok],xs[ok],yd[ok]
    nx_=-gxd[ys,xs];ny_=-gyd[ys,xs];nn=np.hypot(nx_,ny_)+1e-6
    lam=np.clip(.72+.35*(-nx_/nn)+.15*(ny_/nn),.35,1.15)
    tt=np.clip(t+.06*lowN[ys,xs],0,1)
    col=np.where((tt<.5)[:,None],soil[None,:]+(deep-soil)[None,:]*0,soil[None,:])
    col=soil[None,:]*(1-tt[:,None])+deep[None,:]*tt[:,None]
    strata=1+.05*np.sin((d/F+6*lowN[ys,xs])/7)
    mm=np.clip((.16-t)/.12+.25*midN[yd,xs]*(t<.3),0,1)          # moss skirt near the top
    col=col*(1-mm[:,None])+moss[None,:]*mm[:,None]
    col*=(lam*strata*(1+.06*midN[yd,xs])*(1-.25*t))[:,None]
    body[yd,xs]=col;ba[yd,xs]=1
A=np.maximum(top,ba)
RGB=np.where(top[...,None]>0,out,body)
# soft contact shadow just under the top rim
img=np.dstack([np.clip(RGB,0,255),A*255]).astype(np.float32)
# downsample 3x -> 2x (antialias)
OUTW,OUTH=DW*2,DH*2
pm=img.copy();pm[...,:3]*=pm[...,3:4]/255
pm=cv2.resize(pm,(OUTW,OUTH),interpolation=cv2.INTER_AREA)
al=np.clip(pm[...,3:4],1e-3,None)
res=np.dstack([np.clip(pm[...,:3]*255/al,0,255),pm[...,3]]).astype(np.uint8)
Image.fromarray(res).save('island3.png')
Image.fromarray(res).save('island3.webp',quality=90,method=6)
bg=Image.new('RGBA',(OUTW,OUTH),(20,70,105,255));bg.alpha_composite(Image.fromarray(res));bg.convert('RGB').resize((DW,DH),Image.LANCZOS).save('icheck3.png')
bg.convert('RGB').crop((500,350,1300,950)).save('icheck3_zoom.png')
