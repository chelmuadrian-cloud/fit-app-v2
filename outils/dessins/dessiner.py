"""Fabrique public/dessins-homme.webp et public/dessins-femme.webp : une illustration par mouvement, tirée de la 3D.
La page rend trois images par pose (matière, orientation, distance) ; le dessin se fait ici : aplats, une ombre nette, traits fins.
Usage : python3 outils/dessins/dessiner.py          (demande Playwright, Chrome, numpy et opencv-python)
L'ordre des dessins est celui de DESSINS dans src/dessins.ts. Un nouveau mouvement s'ajoute à la fin de la liste, avec son réglage ici si besoin."""
import asyncio, base64, functools, http.server, pathlib, re, threading
import cv2, numpy as np
from playwright.async_api import async_playwright

RACINE = pathlib.Path(__file__).parents[2]
ORDRE = re.findall(r"'(\w+)'", re.search(r"DESSINS = \[(.*?)\]", (RACINE / 'src/dessins.ts').read_text(), re.S)[1])
COLONNES, COTE, RENDU = 10, 192, 1900

# ph : moment du mouvement ; zoom : recul de la caméra ; obj : part du matériel gardée dans le cadre (x, y) ; bas : ne cadrer que le bas du corps
REGLAGES = {
    'burpee': {'ph': 0.2},
    'curl': {'ph': 0.42},
    'curle': {'ph': 0.42},
    'dc': {'ph': 0.5},
    'dch': {'ph': 0.5},
    'dips': {'ph': 0.5},
    'elliptique': {'obj': (0.5, 0.4), 'zoom': 1.25},
    'escalier': {'obj': (0.5, 0.4), 'zoom': 1.25},
    'fente': {'ph': 0.52},
    'fentec': {'ph': 0.52},
    'fentesac': {'ph': 0.75},
    'goblet': {'ph': 0.52},
    'hip': {'ph': 0.42},
    'incl': {'ph': 0.5},
    'jambes': {'ph': 0.42},
    'lat': {'ph': 0.42},
    'marche': {'obj': (0.5, 0.6), 'zoom': 1.3},
    'mil': {'ph': 0.42, 'obj': (0.0, 0.9), 'zoom': 1.3},
    'mile': {'ph': 0.42},
    'mollets': {'ph': 0.45, 'zoom': 1.35, 'bas': 0.42},
    'pike': {'ph': 0.5},
    'pompe4': {'ph': 0.5},
    'pont': {'ph': 0.42},
    'press': {'ph': 0.5, 'obj': (0.45, 0)},
    'rameur': {'obj': (0.35, 0), 'zoom': 1.2},
    'row': {'ph': 0.42},
    'rowe': {'ph': 0.42},
    'rowh': {'ph': 0.42},
    'sdt': {'ph': 0.04},
    'sdtr': {'ph': 0.42},
    'ski': {'ph': 0.2, 'obj': (0.3, 0.6), 'zoom': 1.3},
    'spush': {'obj': (0.45, 0), 'zoom': 1.2},
    'sqb': {'ph': 0.52},
    'sqc': {'ph': 0.52},
    'sqh': {'ph': 0.52},
    'step': {'ph': 0.42},
    'sup': {'ph': 0.42},
    'swing': {'ph': 0.42, 'obj': (0.8, 0)},
    'tapis': {'obj': (0.35, 0.3), 'zoom': 1.25},
    'tirh': {'ph': 0.42},
    'tirv': {'ph': 0.42},
    'trac': {'ph': 0.42},
    'tri': {'ph': 0.42},
    'velo': {'obj': (0.35, 0.6), 'zoom': 1.25},
    'wall': {'ph': 0},
    'dipb': {'ph': 0.45, 'obj': (0.3, 0.55), 'zoom': 1.25},
    'ecinc': {'ph': 0.5},
    'ecp': {'ph': 0.2, 'zoom': 1.2},
    'cinc': {'ph': 0.42},
    'cpup': {'ph': 0.35, 'obj': (0.4, 0), 'zoom': 1.2},
    'marteau': {'ph': 0.42},
    'latp': {'ph': 0.42, 'obj': (0.45, 0), 'zoom': 1.2},
    'latm': {'ph': 0.42},
    'oisp': {'ph': 0.42, 'obj': (0.3, 0), 'zoom': 1.2},
    'oish': {'ph': 0.42},
    'facep': {'ph': 0.38, 'obj': (0.5, 0), 'zoom': 1.2},
    'tritete': {'ph': 0.4, 'obj': (0, 1)},
    'triinv': {'ph': 0.42},
    'pullov': {'ph': 0.13, 'obj': (0.5, 0.5), 'zoom': 1.2},
    'tirvs': {'ph': 0.42},
    'lombe': {'ph': 0.36, 'obj': (0.6, 0.6), 'zoom': 1.15},
    'shrb': {'ph': 0.42},
    'shrh': {'ph': 0.42},
    'bulg': {'ph': 0.5, 'obj': (0.6, 0), 'zoom': 1.15},
    'legext': {'ph': 0.4, 'obj': (0.6, 0.5)},
    'legcurl': {'ph': 0.33, 'obj': (0, 0.7), 'zoom': 1.15},
    'molm': {'ph': 0.45, 'obj': (0, 0.4), 'zoom': 1.2},
    'molass': {'ph': 0.42, 'obj': (0.6, 0.5), 'zoom': 1.15},
    'curlinv': {'ph': 0.4, 'obj': (0.6, 0)},
    'pflex': {'ph': 0.42, 'obj': (0.5, 0)},
    'pext': {'ph': 0.42, 'obj': (0.5, 0)},
    'crunch': {'ph': 0.42},
}

COULEURS = {'peau': ('#f2c9a8', '#cf9a78'),
    'cheveux': ('#4a2f22', '#35211a'),
    'haut': ('#3fd6cd', '#27a59e'),
    'bas': ('#23506f', '#183a56'),
    'chaussures': ('#f4fbfa', '#b4ccd6'),
    'muscle': ('#f2c9a8', '#cf9a78'),
    'metal': ('#dfeaef', '#9fb7c3'),
    'sombre': ('#5d8ba5', '#446f88'),
    'turquoise': ('#3fd6cd', '#27a59e'),
    'jaune': ('#ffd21f', '#dba800'),
    'trait': '#17344b'}
NOMS = ['', 'peau', 'cheveux', 'haut', 'bas', 'chaussures', 'muscle', 'metal', 'sombre', 'turquoise', 'jaune', 'sombre']
hexa = lambda h: np.array([int(h[i:i + 2], 16) for i in (5, 3, 1)], np.float32)

def dessiner(p, st=COULEURS, sortie=COTE, marge=1.09,trait=1.9,cadre=None,bas=0):
    idm=np.rint(p[0][:,:,2].astype(np.float32)*16/255).astype(np.int32);idm[p[0][:,:,3]<8]=0;idm=np.clip(idm,0,11)
    nor=p[1][:,:,2::-1].astype(np.float32)/127.5-1
    R=p[2][:,:,2].astype(np.float32);G=p[2][:,:,1].astype(np.float32)
    z=(np.round(R/255*256-G/255)+G/255)/256*8;z[idm==0]=9
    corps=(idm>0)&(idm<7)
    if bas:
        yy=np.nonzero(corps.any(1))[0];corps=corps&(np.arange(corps.shape[0])[:,None]>yy.min()+(yy.max()-yy.min())*bas)
    ys,xs=np.nonzero(corps);x0,x1,y0,y1=xs.min(),xs.max(),ys.min(),ys.max()
    if cadre:
        ax,ay=cadre.get('obj',(0,0));ys2,xs2=np.nonzero(idm>0)
        x0=min(x0,int(x0+(xs2.min()-x0)*ax));x1=max(x1,int(x1+(xs2.max()-x1)*ax));y0=min(y0,int(y0+(ys2.min()-y0)*ay));y1=max(y1,int(y1+(ys2.max()-y1)*ay))
    # le plus petit rond qui contient le corps (à peu près) : le centre de la boîte, puis le point le plus loin
    c=((x0+x1)/2,(y0+y1)/2);q=corps if not cadre else (idm>0)&(np.arange(idm.shape[1])[None]>=x0)&(np.arange(idm.shape[1])[None]<=x1)&(np.arange(idm.shape[0])[:,None]>=y0)&(np.arange(idm.shape[0])[:,None]<=y1)
    pts=np.column_stack(np.nonzero(q)[::-1]).astype(np.float32);(cx,cy),r=cv2.minEnclosingCircle(cv2.convexHull(np.ascontiguousarray(pts[::7])))
    r*=marge;n=int(round(2*r));a,b=int(round(cx-r)),int(round(cy-r))
    def cut(m,v):
        o=np.full((n,n)+m.shape[2:],v,m.dtype);ya,yb=max(0,b),min(m.shape[0],b+n);xa,xb=max(0,a),min(m.shape[1],a+n);o[ya-b:yb-b,xa-a:xb-a]=m[ya:yb,xa:xb];return o
    idm,nor,z=cut(idm,0),cut(nor,0.),cut(z,9.)
    S=5;N=sortie*S
    # le muscle qui travaille n'est pas dessiné : il compte comme de la peau. Puis on enlève les petites taches.
    idm[idm==6]=1
    for i in range(1,6):
        k,lab,sta,_=cv2.connectedComponentsWithStats((idm==i).astype(np.uint8),connectivity=4)
        for c in range(1,k):
            if sta[c,4]<(n*.022)**2:
                x,y,w,h=sta[c,:4];pad=3;Y,X=slice(max(0,y-pad),y+h+pad),slice(max(0,x-pad),x+w+pad);t=lab[Y,X]==c;au=cv2.dilate(t.astype(np.uint8),np.ones((5,5)))>0;v=idm[Y,X][au&~t];v=v[(v>0)&(v<6)&(v!=i)]
                if len(v)>4:idm[Y,X][t]=np.bincount(v).argmax()
    up=lambda m,f:cv2.resize(m,(N,N),interpolation=f)
    # contours de matières adoucis : on agrandit chaque masque séparément
    M=[cv2.GaussianBlur(up((idm==i).astype(np.float32),cv2.INTER_LINEAR),(0,0),S*.30) for i in range(12)];idm=np.argmax(np.stack(M),0).astype(np.int32);del M
    nor=up(nor,cv2.INTER_LINEAR);z=up(z,cv2.INTER_NEAREST);z=cv2.medianBlur(z.astype(np.float32),5);z[idm==0]=9
    k=cv2.GaussianBlur(nor,(0,0),S*1.6);k/=np.maximum(1e-3,np.linalg.norm(k,axis=2,keepdims=True))
    L=np.array([-.45,.75,.48]);L/=np.linalg.norm(L);lum=np.clip((k@L-.12)/.08,0,1)[:,:,None]
    img=np.zeros((N,N,3),np.float32)
    for i in range(1,12):
        m=idm==i
        if m.any():
            c1,c2=[hexa(h) for h in st[NOMS[i]]];img[m]=(c2+(c1-c2)*lum)[m]
    # traits : posés du côté de ce qui est derrière, pour ne pas manger les objets fins
    e=np.zeros((N,N),np.uint8);f=np.zeros((N,N),np.uint8);D=2
    for dx,dy in((D,0),(-D,0),(0,D),(0,-D)):
        z2=np.roll(z,(-dy,-dx),(0,1));i2=np.roll(idm,(-dy,-dx),(0,1));n2=np.roll(nor,(-dy,-dx),(0,1))
        e|=((z-z2>.035)&(i2>0)).astype(np.uint8)
        f|=((i2!=idm)&(idm>0)&(i2>0)&(np.abs(z-z2)<=.035)).astype(np.uint8)
        f|=((idm>6)&(i2>6)&((n2*nor).sum(2)<.5)&(np.abs(z-z2)<=.035)).astype(np.uint8)
    def epais(m,w):
        w=max(1,int(round(w*S)));return cv2.dilate(m,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(w,w)))
    # le trait d'un objet de devant ne déborde pas sur lui
    e=epais(e,trait);devant=cv2.erode(z.astype(np.float32),np.ones((3,3)))
    zmin=cv2.erode(z.astype(np.float32),cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(int(trait*S)|1,)*2));e=e*((z-zmin>.03).astype(np.uint8))
    f=epais(f,trait*.42)*(idm>0)
    e=np.maximum(e,f).astype(np.float32);e=cv2.GaussianBlur(e,(0,0),S*.28)[:,:,None]
    al=np.maximum((idm>0).astype(np.float32),e[:,:,0]);img=img*(1-e)+hexa(st['trait'])*e
    img[(idm==0)]=hexa(st['trait'])
    pm=np.dstack([img*al[:,:,None],al*255]);pm=cv2.resize(pm,(sortie,sortie),interpolation=cv2.INTER_AREA);A=pm[:,:,3:4]/255
    return np.dstack([np.where(A>0,pm[:,:,:3]/np.maximum(A,1e-4),0),pm[:,:,3]]).clip(0,255).astype(np.uint8)

class Muet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass

async def main():
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 8138), functools.partial(Muet, directory=RACINE))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    async with async_playwright() as p:
        b = await p.chromium.launch(channel='chrome', args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        g = await b.new_page()
        await g.goto('http://127.0.0.1:8138/outils/dessins/page.html')
        await g.evaluate('init()')
        for s, nom in (('h', 'homme'), ('f', 'femme')):
            lignes = -(-len(ORDRE) // COLONNES)
            planche = np.zeros((lignes * COTE, COLONNES * COTE, 4), np.uint8)
            for i, m in enumerate(ORDRE):
                c = REGLAGES.get(m, {})
                r = await g.evaluate('([a,b,c,d,o])=>{window.LACET=0;window.ZOOM=o.zoom||1.1;window.CACHE=[];window.VUE=o.vue;return poser(a,b,c,d)}', [m, s, c.get('ph', .4), RENDU, c])
                passes = [cv2.imdecode(np.frombuffer(base64.b64decode(u.split(',')[1]), np.uint8), cv2.IMREAD_UNCHANGED) for u in r]
                y, x = i // COLONNES * COTE, i % COLONNES * COTE
                planche[y:y + COTE, x:x + COTE] = dessiner(passes, cadre={'obj': c['obj']} if 'obj' in c else None, bas=c.get('bas', 0))
            cv2.imwrite(str(RACINE / f'public/dessins-{nom}.webp'), planche, [cv2.IMWRITE_WEBP_QUALITY, 86])
        await b.close()

if __name__ == '__main__': asyncio.run(main())
