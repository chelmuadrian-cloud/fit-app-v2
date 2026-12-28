"""Les coiffures (MakeHuman, licence CC0) ajustées à nos deux têtes : public/3d/cheveux. À relancer seulement pour en changer.
SOURCES : le même dossier que corps.py, avec en plus ara3d-data/ (paquet npm ara3d-data 1.4.0, « npm pack », modèles MakeHuman CC0)."""
import os,gzip,struct,json,base64
import numpy as np
ICI=os.path.dirname(os.path.abspath(__file__)); SOURCES=os.environ.get('SOURCES','sources')+'/'; AS=SOURCES+'ara3d-data/package/assets/'
src=open(ICI+'/corps.py').read()
i=src.index("import gzip,struct\nD=SOURCES"); exec(src[:i],globals())
j=src.index('def resserre(v)'); k=src.index('sexes={k:resserre'); exec(src[j:k],globals())
cat=json.load(open(AS+'catalog.json'))
def pack(f):
    b=gzip.open(AS+f).read(); n=struct.unpack('<I',b[4:8])[0]; h=json.loads(b[8:8+n]); o0=8+n; o0+=(-o0)%4; o0=8+n if (8+n)%4==0 else o0
    A={}
    for a in h['arrays']: A[a['name']]=np.frombuffer(b,{'Uint32Array':'<u4','Float32Array':'<f4','Uint8Array':'u1'}[a['type']],a['length'],o0+a['offset'])
    return h['meta'],A
def ajuste(f,v):
    """Le modèle f posé sur le corps v (sommets MakeHuman complets, en dm)."""
    m,A=pack(f); rf=A['refs'].reshape(-1,3).astype(int); rw=A['weights'].reshape(-1,3); of=A['offsets'].reshape(-1,3); sc=np.ones(3)
    for q,x in enumerate(m['scale']):
        if x: sc[q]=abs(v[int(x[0])][q]-v[int(x[1])][q])/x[2]
    p=(v[rf]*rw[:,:,None]).sum(1)+of*sc; w=(W0[rf]*np.abs(rw[:,:,None])).sum(1); w/=np.maximum(w.sum(1,keepdims=True),1e-9)
    # coins : un sommet par couple (point, uv)
    fs=A['faceSizes'].astype(int); fv=A['faceVerts'].astype(int); fu=A['faceUVs'].astype(int); uv=A['uvs'].reshape(-1,2); T=[]; o=0; key={}
    def c(a,b): return key.setdefault((a,b),len(key))
    if len(fs)*4==len(fv): st=[4]*len(fs)
    else: st=fs
    o=0
    for n,s in zip(fs,st):
        q=[c(fv[o+e],fu[o+e]) for e in range(n)]; o+=s
        for e in range(1,n-1): T.append((q[0],q[e],q[e+1]))
    kk=np.array(list(key)); return p[kk[:,0]],uv[kk[:,1]],w[kk[:,0]],np.array(T),m,kk[:,0]
sexes={'f':resserre(body('female',.72)),'h':resserre(body('male',1.0))}
from PIL import Image
OUT=ICI+'/../../public/3d/cheveux/'; os.makedirs(OUT,exist_ok=True); [os.remove(OUT+f) for f in os.listdir(OUT)]
STYLES={'h':dict(brosse='short01',meche='culturalibre_hair_05',rase='short04',afro='afro01',chignon='rehmanpolanski_hair_bun_brown'),
 'f':dict(long='long01',chignon='rehmanpolanski_hair_bun_brown',tresse='braid01',carre='toigo_curled_under_bob',frange='toigo_blunt_bob_with_bangs',court='short03',afro='afro01')}
BASE={'court-h':'culturalibre_hair_02','queue-f':'ponytail01'}
C=json.loads(open(ICI+'/../../public/3d/corps.js').read().split('window.CORPS=')[1].rstrip().rstrip(';'))
e=lambda a:base64.b64encode(np.ascontiguousarray(a).tobytes()).decode(); H={x['id']:x for x in cat['hair']}
fait={}
def texture(id,nom):
    if id in fait: return fait[id]
    m=H[id]['material']; im=Image.open(AS+'textures/'+m['dye']).convert('RGBA'); al=Image.open(AS+'textures/'+m['diffuse']).convert('RGBA').getchannel('A').resize(im.size)
    if im.getchannel('A').getextrema()[0]==255: im.putalpha(al)
    a=np.asarray(im).astype(float); L=a[...,:3].mean(-1)
    if L.std()<1: d=Image.open(AS+'textures/'+m['diffuse']).convert('RGBA').resize(im.size); a=np.asarray(d).astype(float); L=a[...,:3].mean(-1)
    w=a[...,3]>128; ml=np.median(L[w]); hi=np.percentile(L[w],97)
    # même clarté moyenne pour toutes : la couleur choisie fait le reste
    g=np.clip(np.maximum(L/ml,.30)**(.62)*150,0,255); g=np.where(a[...,3]<100,90,g); o=np.dstack([g,g,g,a[...,3]]).astype('u1'); im=Image.fromarray(o,'RGBA').resize((640,640),Image.LANCZOS)
    f=nom+'.webp'; im.save(OUT+f,quality=74,alpha_quality=80,method=6,exact=True); fait[id]=f; print(f,os.path.getsize(OUT+f)//1000,'Ko',round(ml),round(hi)); return f
for s in 'fh':
    va=sexes[s]*.1; jt=np.array([J(sexes[s],*HD[b]) for b in B])*.1; dy=jt[4][1]-C['j'+s][4][1]
    for nom,id in STYLES[s].items():
        p,u,w,T,m,_=ajuste(H[id]['file'],sexes[s]); p=p*.1; p[:,1]-=dy
        if len(p)>65535: print('trop',nom)
        ny=C['j'+s][3][1]; c=np.clip((ny+.06-p[:,1])/.12,0,1) if nom in('long','tresse') else np.zeros(len(p)); c=c*c*(3-2*c)
        d=dict(p=e(np.round(p*16000).clip(-32767,32767).astype('<i2')),u=e(np.round(np.clip(u,0,1)*65535).astype('<u2')),i=e(T.ravel().astype('<u2')),t=texture(id,id.replace('culturalibre_hair_05','meche').replace('rehmanpolanski_hair_bun_brown','chignon').replace('toigo_curled_under_bob','carre').replace('toigo_blunt_bob_with_bangs','frange')))
        if c.max()>0: d['c']=e(np.round(c*255).astype('u1'))
        f=f'{OUT}{s}-{nom}.json'; json.dump(d,open(f,'w'),separators=(',',':')); print(s,nom,len(p),os.path.getsize(f)//1000,'Ko',p.min(0).round(3),p.max(0).round(3))
for nom,id in BASE.items(): texture(id,nom)
