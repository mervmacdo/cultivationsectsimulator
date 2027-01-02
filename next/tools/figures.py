# Small sect-map figures from the painted battle pictures. Each output holds the picture on the left and, on the
# right, where the robe is (red = how light the cloth is) and where the sword blade is (green), so the game can dye them.
import numpy as np
from PIL import Image
import pathlib; P=pathlib.Path(__file__).resolve().parent.parent/'public'; S=f'{P}/battle/'; O=f'{P}/sect/'
H=760; C=8
RULE={'sword':dict(sat=(0,.17),min=.36,ref=.95),'woman':dict(hue=(190,262),sat=(.12,1),min=.15,ref=.86),'elder':dict(hue=(235,335),sat=(.1,1),min=.08,ref=.5)}
def hsv(a):
    r,g,b=[a[...,i].astype(float) for i in range(3)]; hi=a[...,:3].max(-1).astype(float); lo=a[...,:3].min(-1).astype(float); sp=hi-lo
    sat=np.where(hi>0,sp/np.maximum(hi,1),0); s=np.maximum(sp,1e-6)
    hue=np.where(hi==r,((g-b)/s+6)%6,np.where(hi==g,(b-r)/s+2,(r-g)/s+4))*60
    return np.where(sp==0,0,hue),sat,hi/255
def bare(a):
    r,g,b=[a[...,i].astype(float) for i in range(3)]; sat=(r-b)/np.maximum(r,1)
    sk=(a[...,3]>128)&(r>165)&(r>g)&(g>b)&(sat>.19)&(sat<.55)&((g-b)/np.maximum(r-b,1)<.62)
    h,w=sk.shape; ch,cw=-(-h//C),-(-w//C); n=np.zeros((ch,cw))
    for y in range(ch):
        for x in range(cw): n[y,x]=sk[y*C:y*C+C,x*C:x*C+C].sum()
    def near(k):
        p=np.pad(n,k); return sum(p[k+dy:k+dy+ch,k+dx:k+dx+cw] for dy in range(-k,k+1) for dx in range(-k,k+1))/(C*C*(2*k+1)**2)
    m=(near(1)>.3)|(near(2)>.24); return np.kron(m,np.ones((C,C),bool))[:h,:w]
def load(name,art,size=1):
    im=Image.open(S+name+'.webp').convert('RGBA'); h=round(H*size); im=im.resize((round(im.width*h/im.height),h),Image.LANCZOS); a=np.array(im)
    hh,ww=a.shape[:2]; yy,xx=np.mgrid[0:hh,0:ww]
    if name=='woman': # no lightning while she goes about her day
        zone=(xx>ww*.60)&(yy<hh*.37)
        hu,sa,v=hsv(a); warm=(a[...,0].astype(int)>a[...,2].astype(int)+8)|(v<.35)
        a[zone&~warm&~((xx<ww*.8)&(yy>hh*.29)),3]=0
        a[(xx>ww*.84)&(yy<hh*.37),3]=0
    hu,sa,v=hsv(a); R=RULE.get(art); m=np.zeros_like(a)
    if R:
        k=(a[...,3]>0)&~bare(a)&(v>=R['min'])&(sa>=R['sat'][0])&(sa<=R['sat'][1])
        if 'hue' in R: k&=(hu>=R['hue'][0])&(hu<=R['hue'][1])
        m[...,0]=np.where(k,np.clip(v/R['ref']*170,0,255),0); m[...,2]=np.where(k,255,0)
    if art=='sword':
        g=(a[...,3]>40)&(hu>110)&(hu<185)&(sa>.14)
        g&=(yy>hh*.52)&(xx>ww*.28) if name=='sword' else (xx>ww*.40)
        m[...,1]=np.where(g,np.clip(v*200,0,255),0); m[...,0][g]=0; m[...,2][g]=0
    m[...,3]=255
    return Image.fromarray(a),Image.fromarray(m)
def seat(im,cut,end,squash,wide):
    w,h=im.size; top=im.crop((0,0,w,round(h*cut))); low=im.crop((0,round(h*cut),w,round(h*end)))
    lh=round(low.height*squash); lw=round(w*wide); low=low.resize((lw,lh),Image.LANCZOS)
    out=Image.new('RGBA',(lw,top.height+lh),(0,0,0,0)); ov=0
    out.paste(low,(0,top.height-ov)); out.paste(top,((lw-w)//2,0)); return out
def save(name,im,m,h):
    w=round(im.width*h/im.height); im=im.resize((w,h),Image.LANCZOS); m=m.resize((w,h),Image.LANCZOS)
    o=Image.new('RGBA',(w*2,h)); o.paste(im,(0,0)); o.paste(m,(w,0)); o.save(O+f'fig-{name}.webp',quality=88,exact=True,alpha_quality=95); print(name,w,h)
for a in ['sword','woman','elder']:
    im,m=load(a,a); save(a,im,m,300)
    save(a+'-sit',seat(im,.56,.93,.34,1.0),seat(m,.56,.93,.34,1.0),round(300*(.56+.37*.34)))
    im,m=load(a+'-act',a,.776 if a=='sword' else 1); save(a+'-act',im,m,round(300*(.776 if a=='sword' else 1)))
im=Image.open(S+'wolf.webp').convert('RGBA'); im.resize((220,round(220*im.height/im.width)),Image.LANCZOS).save(O+'fig-wolf.webp',quality=85)
