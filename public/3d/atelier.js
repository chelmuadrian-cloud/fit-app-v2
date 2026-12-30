/* L'atelier : une personne en image, dessinée une fois sur le téléphone puis gardée. Même soleil, même ciel et même appareil photo que les décors livrés. */
(()=>{
const T=THREE,F=Fit3D,{v,uni}=F,lin=c=>new T.Color(c).convertSRGBToLinear();
/* ---- La lumière du soir : le soleil et un point du ciel, différents à chaque passage. La moyenne donne des ombres douces. ---- */
const SOLEIL=v(.34,.74,.6).normalize(),OR=Math.PI*(3-Math.sqrt(5)),PART={soleil:.60,ciel:.30,fond:.10};
const soleils=(i,n)=>{const r=.045*Math.sqrt((i+.5)/n),a=i*OR,x=v().crossVectors(SOLEIL,v(0,1,0)).normalize(),y=v().crossVectors(x,SOLEIL);return SOLEIL.clone().addScaledVector(x,r*Math.cos(a)).addScaledVector(y,r*Math.sin(a)).normalize()};
const ciels=(i,n)=>{/* ordre mélangé : chaque début de suite couvre déjà tout le ciel */const u=((i*.61803398875+.37)%1),y=Math.sqrt(1-u*.86),r=Math.sqrt(1-y*y),a=i*OR*1.0+.6;return v(Math.cos(a)*r,y,Math.sin(a)*r)};
const teinteCiel=d=>{const h=Math.pow(1-d.y,1.4),s=Math.max(0,d.x*SOLEIL.x+d.z*SOLEIL.z)*1.2;return lin('#a9c3ee').lerp(lin('#f0d9cf'),Math.min(1,h*.8)).lerp(lin('#ffd2a0'),Math.min(.8,s*h))};
const eclairer=(s,{t=2.7,carte=2048,loin=7,biais=-.0005,normal=.012}={})=>{const l=(c,i)=>{const k=new T.DirectionalLight(c,i);k.castShadow=true;k.shadow.mapSize.set(carte,carte);Object.assign(k.shadow.camera,{left:-t,right:t,top:t,bottom:-t,near:.1,far:loin*2});k.shadow.bias=biais;k.shadow.normalBias=normal;k.shadow.radius=1.5;s.add(k,k.target);return k},so=l('#ffd29a',2.55),ci=l('#b8cdf2',1.65),h=new T.HemisphereLight('#b9cbe8','#7a6a50',.26);s.add(h);
 return(i,n,Q,c=v(),studio=false)=>{
  // Deux boîtes à lumière qui suivent le point de vue, y compris de dos.
  const r=.36*Math.sqrt((i+.5)/n),x=r*Math.cos(i*OR),y=r*Math.sin(i*OR);
  const a=studio?v(-.82+x,.84+y,.9).normalize():soleils(i,n);
  const b=studio?v(.84-x,.56-y,-.69).normalize():ciels(i,n);
  so.color.set(studio?'#fff0e3':'#ffd29a');so.intensity=studio?2.26:2.55;
  ci.color.copy(studio?lin('#c8edff'):teinteCiel(b));ci.intensity=studio?1.95:1.65;
  h.color.set(studio?'#e0eeff':'#b9cbe8');h.groundColor.set(studio?'#dacdc8':'#7a6a50');h.intensity=studio?.56:.26;
  if(Q){a.applyQuaternion(Q);b.applyQuaternion(Q)}so.position.copy(a).multiplyScalar(loin).add(c);so.target.position.copy(c);ci.position.copy(b).multiplyScalar(loin).add(c);ci.target.position.copy(c);return a}};
/* sol invisible qui ne garde que l'ombre */
const solOmbre=(t=12)=>{const fondu={value:0};const m=new T.ShadowMaterial({transparent:true,depthWrite:false});m.userData.fondu=fondu;m.onBeforeCompile=q=>{
 q.uniforms.uFondu=fondu;
 q.vertexShader='varying vec2 vSol;\n'+q.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvSol=position.xy;');
 q.fragmentShader='varying vec2 vSol;uniform float uFondu;\n'+q.fragmentShader.replace(/gl_FragColor\s*=[^;]*;/,`float a=getShadow(directionalShadowMap[0],directionalLightShadows[0].shadowMapSize,directionalLightShadows[0].shadowBias,directionalLightShadows[0].shadowRadius,vDirectionalShadowCoord[0]),b=getShadow(directionalShadowMap[1],directionalLightShadows[1].shadowMapSize,directionalLightShadows[1].shadowBias,directionalLightShadows[1].shadowRadius,vDirectionalShadowCoord[1]);gl_FragColor=vec4(0.,0.,0.,(1.-uFondu*smoothstep(.18,.58,length(vSol)))*(1.-(${PART.soleil.toFixed(2)}*a+${PART.ciel.toFixed(2)}*b+${PART.fond.toFixed(2)})));`)};const o=new T.Mesh(new T.PlaneGeometry(t,t),m);o.rotation.x=-Math.PI/2;o.receiveShadow=true;o.renderOrder=-1;return o};
/* ---- Moyenne de plusieurs passages, en lumière réelle ---- */
const LUT=Float32Array.from({length:256},(_,i)=>{const x=i/255;return x<=.04045?x/12.92:Math.pow((x+.055)/1.055,2.4)}),INV=(()=>{const t=new Uint8ClampedArray(4097);for(let i=0;i<=4096;i++){const x=i/4096;t[i]=Math.round(255*(x<=.0031308?x*12.92:1.055*Math.pow(x,1/2.4)-.055))}return t})();
const souffle=()=>new Promise(r=>setTimeout(r,0));
/** passe(i, n, dx, dy) dessine un passage. Rend une toile. */
const moyenne=async(r,w,h,n,passe,opaque=false)=>{const cible=new T.WebGLRenderTarget(w,h,{encoding:T.sRGBEncoding,minFilter:T.LinearFilter,magFilter:T.LinearFilter,generateMipmaps:false}),A=new Float32Array(w*h*4),b=new Uint8Array(w*h*4);cible.texture.encoding=T.sRGBEncoding;
 try{for(let i=0;i<n;i++){const dx=((i*.7548776662)%1)-.5,dy=((i*.5698402909)%1)-.5;passe(i,n,dx,dy,cible);r.readRenderTargetPixels(cible,0,0,w,h,b);for(let k=0;k<b.length;k+=4){const a=b[k+3];if(!a)continue;A[k]+=LUT[b[k]];A[k+1]+=LUT[b[k+1]];A[k+2]+=LUT[b[k+2]];A[k+3]+=a}if(i%3==2)await souffle()}}finally{r.setRenderTarget(null);cible.dispose()}
 if(r.getContext().isContextLost()||!A.some(x=>x>0)){AT=null;throw new Error('image vide')}
 const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d'),im=g.createImageData(w,h),o=im.data;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const k=((h-1-y)*w+x)*4,j=(y*w+x)*4;let a=opaque?1:A[k+3]/(255*n);if(a<=.002)continue;const R=A[k]/n,G=A[k+1]/n,B=A[k+2]/n,m=Math.max(R,G,B);const q=1/a;/* bruit d'un demi-niveau contre les paliers */const d=(((x*37+y*57)%64)/64-.5)*1.2;
  /* presque transparent et noir : une ombre au sol, bleutée. Plein et noir : un tissu à l'ombre, qui garde sa couleur. */if(!opaque&&m<.0006&&a<.97){o[j]=8;o[j+1]=14;o[j+2]=26;o[j+3]=255*(1-Math.pow(1-a,1/2.2))+d}else{o[j]=INV[Math.min(4096,R*q*4096)|0];o[j+1]=INV[Math.min(4096,G*q*4096)|0];o[j+2]=INV[Math.min(4096,B*q*4096)|0];o[j+3]=255*a}}
 g.putImageData(im,0,0);return c};
/* ---- Les lieux : où se tient la personne, et d'où on la regarde. Les décors livrés sont faits avec ces mêmes nombres. ---- */
const TAILLE=[1200,1320],vu=(x,y,z,az,o={})=>({x,y,z,vue:{az,el:o.el??6,d:o.d??4.5,cible:[x+(o.dx||0),y+(o.h??1.02),z+(o.dz||0)],f:o.f??1930,W:1200,H:1320},elf:o.elf??3,yk:o.yk??.22,neige:!!o.neige});
const LIEUX={salle:vu(9.2,.03,8.1,70,{f:1500,d:3.6,yk:.42}),basket:vu(8.2,-.375,29.2,26),foot:vu(31.6,-.375,6.0,74),unihockey:vu(25.4,-.375,27.2,50),course:vu(21.6,-.385,33.2,40),velo:vu(27.5,-.385,38.8,40,{d:5.0}),raquettes:vu(-10.6,0,10.4,-12,{neige:1,el:6}),autre:vu(21.1,-.385,19.4,60)};
/* hauteur de la neige sous les raquettes, calculée par l'outil des décors */const SOL_NEIGE=4.2594;
/** Le lieu d'un geste, et l'angle sous lequel il se lit le mieux. */
const GESTES={basket:['dribble',-6],foot:['foot',20],unihockey:['unihockey',6],course:['run',-52],velo:['cycliste',-50],raquettes:['raquettes',6]};
/* la carte vue de haut : les mêmes nombres que src/amis/carte.ts et outils/carte/rendre.py */const CARTE={az:42,el:36,d:150,f:9300,cible:[17.2,-.2,10.2],W:3500,H:4100,x0:-95,y0:-190};
/* ---- Une personne, son geste, son matériel ---- */
let AT=null;const ouvrir=()=>{AT??=(async()=>{const S=new F.Scene();Salle.ambiance(S);const s=S.s;/* les lumières de la scène de séance ne servent pas ici */[...s.children].forEach(o=>{if(o.isLight)s.remove(o)});S.fl.visible=S.ring.visible=S.dash.visible=false;const regler=eclairer(s),sol=solOmbre();s.add(sol);const objets=new T.Group();s.add(objets);S.r.toneMappingExposure=.80;S.c.near=.5;S.c.far=60;
 /* un sac à dos ne se porte pas allongé ou sur une machine ; en montagne, on prête un jogging à qui est en short */const adapter=(l,id)=>{const dehors=/^(droit|pouce|croises|biceps|victoire|selfie|ballon|run|marche|raquettes|cycliste)$/.test(id);return{...l,casque:id==='cycliste',acc:(l.acc||[]).filter(([a])=>a!=='sac'||dehors),...(id==='raquettes'&&/^short/.test(l.bas)&&{bas:'jogging'}),...(id==='raquettes'&&/^(debardeur|basket)$/.test(l.haut)&&{haut:'veste'})}};
 /** o : { look, id, ph, w, h, n, vue:{az, el, d, cible, f, W, H, x0, y0}, x, y, z, r, objets, vide, sol } */
 const rendre=async o=>{const Vq=o.vue,c=S.c,r=S.r,M=MOUV[o.id]||MOUV.sqc;let B,mise=null;
  S.load(MOUV[o.id]?o.id:'sqc',o.look.perso);B=S.B;if(!o.vide){mise=await F.habiller(B,adapter(o.look,o.id));await S.pret()}
  uni.uP.value=uni.uZ.value=0;uni.uV.value=0;S.M=M;S.tm=.3;const P=M.at(o.ph??.4,B,.3);B.pose(P);B.w.qp=F.qa(F.X,P.tp??P.t);S.up.forEach(f=>f(B.w,P.k,P));mise?.suivre();B.g.visible=!o.vide;/* une seule pièce, sans la personne : pour les vignettes de la boutique */if(o.seul&&mise){B.g.children.forEach(q=>{q.visible=q===mise.g});mise.g.children.forEach(q=>{q.visible=q.userData.piece===o.seul})}
  if(o.cache==='halt'){const b=new T.Box3();S.prop.children.forEach(q=>{b.setFromObject(q);q.visible=b.min.y<.12})}else S.prop.children.forEach(q=>{if(q.visible===false)q.visible=true});
  objets.clear();for(const[n,x,z,ry]of o.objets||[]){const q=F.vestiaire.OBJ[n]?.();if(q){q.position.set(x,0,z);q.rotation.y=ry||0;objets.add(q)}}
  sol.material.userData.fondu.value=o.studio?1:0;sol.visible=o.sol!==false;/* assis : l'ombre reste sur le coussin */sol.position.set(0,o.assis?.44:0,0);sol.scale.setScalar(o.assis?.06:1);
  /* l'appareil photo, vu depuis la personne tournée de r */const a=Vq.az*Math.PI/180,e=Vq.el*Math.PI/180,D=Vq.d,ci=v(...Vq.cible),pos=v(ci.x+Math.sin(a)*Math.cos(e)*D,ci.y+Math.sin(e)*D,ci.z+Math.cos(a)*Math.cos(e)*D),I=new T.Matrix4().makeRotationY((o.r||0)*Math.PI/180);I.setPosition(o.x||0,o.y||0,o.z||0);I.invert();const Q=new T.Quaternion().setFromRotationMatrix(I);
  if(o.studio)Q.setFromAxisAngle(v(0,1,0),a);
  c.fov=2*Math.atan((Vq.H||o.h)/2/Vq.f)*180/Math.PI;c.aspect=(Vq.W||o.w)/(Vq.H||o.h);c.near=Vq.near??Math.max(.3,D-14);c.far=Vq.far??D+30;c.position.copy(pos).applyMatrix4(I);c.up.set(0,1,0);c.lookAt(ci.clone().applyMatrix4(I));c.updateMatrixWorld(true);
  r.setPixelRatio(1);S.pw=0;const centre=v(0,o.assis?.5:.75,.1),fond=r.getClearAlpha();r.setClearColor(0,0);
  if(r.getContext().isContextLost()){AT=null;throw new Error('3D interrompue')}const toile=await moyenne(r,o.w,o.h,o.n||16,(i,n,dx,dy,cible)=>{const so=regler(i,n,Q,centre,!!o.studio);c.setViewOffset(Vq.W||o.w,Vq.H||o.h,(Vq.x0||0)+dx,(Vq.y0||0)+dy,o.w,o.h);c.updateProjectionMatrix();uni.uK.value.copy(so).transformDirection(c.matrixWorldInverse.copy(c.matrixWorld).invert());r.setRenderTarget(cible);r.clear();r.render(s,c)});
  if(o.seul&&mise){B.g.children.forEach(q=>{q.visible=true});mise.g.children.forEach(q=>{q.visible=true});B.px.cheveux.visible=B.px.chaussures.visible=false}c.clearViewOffset();r.setClearColor(0,fond);S.prop.children.forEach(q=>q.visible=true);return toile};
 /* le matériel autour de soi, dans le repère de l'appareil photo : à droite, vers nous, tourné de */
 const PLACES={gourde:[-.60,.42,0],serviette:[-.98,.30,.25],ballon:[.60,.46,0],ballonor:[.86,.70,0],sacsport:[1.02,.05,-.35],canne:[-1.18,-.10,.2],raquettes:[1.20,-.55,-.25],disques:[-.92,-.35,0],velo:[.05,-.80,1.5708],veloor:[.10,-1.25,1.5708]};
 /** L'image d'une personne dans un lieu : seulement elle, son matériel et son ombre, à poser sur le décor.
     o : { look, lieu, geste, rect:[x, y, largeur, hauteur] dans le décor de 1200 x 1320, w, h, materiel, dos, n } */
 // Hauteurs en mètres dans la pose debout. Le champ horizontal protège les épaules sur écran étroit.
 const studio=o=>{
  const femme=o.look.perso==='f',k=femme?.895:1;
  const plans={
   visage:[femme?1.421:1.572,.52,.47,19,2],
   silhouette:[.91*k,2.09*k,.97*k,17,3],
   haut:[1.29*k,1.13*k,.90*k,16,1],
   bas:[.59*k,1.13*k,.84*k,17,0],
   pieds:[.156,.45,.58,36,13],
   taille:[1.02*k,.55,.67,25,1],
   mains:[.81*k,.55,.93*k,27,3],
   poignet:[.945*k,.30,.39,66,10]
  };
  const [y,H,L,az,el]=plans[o.studio]||plans.silhouette,d=4.6;
  return rendre({look:o.look,id:'droit',ph:0,w:o.w,h:o.h,n:o.n||10,studio:true,sol:['silhouette','pieds','bas'].includes(o.studio),
   vue:{az:o.dos?180-az:az,el,d,cible:[o.studio==='poignet'?.32*k:0,y,o.studio==='pieds'?.05:o.studio==='poignet'?.045:0],f:d*o.h/Math.max(H,L*o.h/o.w),W:o.w,H:o.h}});
 };
 const portrait=async o=>{if(o.studio)return studio(o);const L=LIEUX[o.lieu]||LIEUX.salle,sport=GESTES[o.lieu],id=MOUV[o.geste]?o.geste:sport?sport[0]:'droit',M=MOUV[id],pose=/^(droit|pouce|croises|biceps|victoire|selfie|ballon)$/.test(id),az0=sport&&id===sport[0]?sport[1]:pose?20:Math.max(-60,Math.min(66,M.vue?.[0]??50)),A=(o.dos?200:az0),V=L.vue,k=o.w/o.rect[2],y=L.neige?SOL_NEIGE:L.y;
  const ci=[...V.cible];if(L.neige)ci[1]+=SOL_NEIGE-L.y;let mat=o.materiel||[];const a=A*Math.PI/180;
  /* une machine prend la place : on ne garde que ce qui tient devant */if(!pose&&!sport){S.load(id,o.look.perso);const b=new T.Box3().setFromObject(S.prop);if(b.max.x-b.min.x>1.3||b.max.z-b.min.z>1.3)mat=mat.filter(m=>/^(gourde|serviette|ballon)/.test(m))}
  const objets=mat.filter(m=>PLACES[m]).map(m=>{const[u,w,r]=PLACES[m];return[m,u*Math.cos(a)+w*Math.sin(a),-u*Math.sin(a)+w*Math.cos(a),a+r]});
  return rendre({look:o.look,id,ph:id==='run'?.0:id==='cycliste'?.2:pose||sport?0:.42,w:o.w,h:o.h,n:o.n||16,r:V.az-A,x:L.x,y,z:L.z,objets,vue:{...V,cible:ci,f:V.f*k,W:V.W*k,H:V.H*k,x0:o.rect[0]*k,y0:o.rect[1]*k}})};
 /** Une personne à sa place sur la carte, ou une machine vide. o : { look, geste, x, y, z, r, assis, vide, rect:[x, y, largeur, hauteur] en points de la carte, k : finesse, n } */
 const place=o=>{const id=MOUV[o.geste]?o.geste:'droit',M=MOUV[id],pose=/^(droit|pouce|croises|biceps|victoire|selfie|ballon)$/.test(id),A=pose?20:Math.max(-60,Math.min(66,M.vue?.[0]??50)),k=o.k||2,C=CARTE,[x,y,w,h]=o.rect;
  return rendre({look:o.look||{perso:'h',peau:3,acc:[]},id,ph:id==='run'?0:id==='cycliste'?.2:pose||o.assis||/^(basket|dribble|foot|unihockey|raquettes)$/.test(id)?0:.42,w:Math.round(w*k),h:Math.round(h*k),n:o.n||12,x:o.x,y:o.y,z:o.z,r:o.r??C.az-A,assis:o.assis,vide:o.vide,cache:id==='incl'||id==='step'?'halt':null,vue:{...C,f:C.f*k,W:C.W*k,H:C.H*k,x0:(C.x0+x)*k,y0:(C.y0+y)*k,near:C.d-60,far:C.d+60}})};
 return{S,rendre,portrait,place}})();AT.catch(()=>{AT=null});return AT};
window.Atelier={LIEUX,GESTES,TAILLE,CARTE,ouvrir,eclairer,moyenne,SOLEIL,solOmbre};
})();
