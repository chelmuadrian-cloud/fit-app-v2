/* Les habits : chacun est une peau de tissu tirée du corps au repos, écartée, tendue, puis plissée. Rien n'est enregistré, tout se calcule une fois par personne. */
(()=>{
const T=THREE,F=Fit3D,{v,bi,surf:K}=F,{NT,mp,idx,idr,SI,SW,spread}=K,V3=T.Vector3,R90=Math.PI/2;
const lin=c=>new T.Color(c).convertSRGBToLinear(),cl=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),sm=(a,b,x)=>{x=cl((x-a)/(b-a));return x*x*(3-2*x)},li=(a,b,k)=>a+(b-a)*k;
/* ---- Bruit ---- */
const h1=(x,y,z)=>{const n=Math.sin(x*127.1+y*311.7+z*74.7)*43758.5453;return n-Math.floor(n)};
const bruit=(x,y,z)=>{const i=Math.floor(x),j=Math.floor(y),k=Math.floor(z);let a=x-i,b=y-j,c=z-k;a=a*a*(3-2*a);b=b*b*(3-2*b);c=c*c*(3-2*c);let r=0;for(let p=0;p<8;p++)r+=h1(i+(p&1),j+(p>>1&1),k+(p>>2))*((p&1?a:1-a)*(p>>1&1?b:1-b)*(p>>2?c:1-c));return r*2-1};
/* ---- Voisins sur la surface lissée ---- */
let VO=null;const voisins=()=>{if(VO)return VO;const d=new Uint16Array(NT),vu=new Set(),l=[];for(let i=0;i<idx.length;i+=3)for(let k=0;k<3;k++){const a=idx[i+k],b=idx[i+(k+1)%3],c=a<b?a*70000+b:b*70000+a;if(!vu.has(c)){vu.add(c);l.push(a,b);d[a]++;d[b]++}}const o=new Uint32Array(NT+1);for(let i=0;i<NT;i++)o[i+1]=o[i]+d[i];const n=new Uint32Array(l.length),p=o.slice();for(let i=0;i<l.length;i+=2){n[p[l[i]]++]=l[i+1];n[p[l[i+1]]++]=l[i]}return VO={o,n}};
const laplace=(q,m,k,n=1)=>{const{o,n:w}=voisins();let a=q;while(n--){const b=a.slice();for(let i=0;i<NT;i++){const e=m?m[i]*k:k;if(e<=0)continue;let x=0,y=0,z=0,c=0;for(let j=o[i];j<o[i+1];j++){const t=w[j]*3;x+=a[t];y+=a[t+1];z+=a[t+2];c++}if(!c)continue;const u=i*3;b[u]+=(x/c-a[u])*e;b[u+1]+=(y/c-a[u+1])*e;b[u+2]+=(z/c-a[u+2])*e}a=b}return a};
/* ---- Mesures du corps au repos : où est chaque point sur le bras, la jambe, la main ---- */
const mesures=B=>{if(B.me)return B.me;const P=B.P,J=n=>B.J[bi[n]],hy=J('thighL').y,ky=J('shinL').y,ay=J('footL').y,sy=J('uarmL').y,sx=J('uarmL').x;
 const Ns=(()=>{let n=laplace(Float32Array.from(B.N),null,.7,26);for(let i=0;i<NT;i++){const l=Math.hypot(n[i*3],n[i*3+1],n[i*3+2])||1;for(let k=0;k<3;k++)n[i*3+k]/=l}return n})();
 const os=Object.keys(bi),bras=new Float32Array(NT),main=new Float32Array(NT),jambe=new Float32Array(NT),tete=new Float32Array(NT);
 for(let i=0;i<NT;i++)for(let k=0;k<4;k++){const w=SW[i*4+k],n=F.C.bones[SI[i*4+k]];if(!w)continue;if(/^(uarm|farm)/.test(n))bras[i]+=w;else if(/^(hand|f\d|thumb)/.test(n)){main[i]+=w;bras[i]+=w}else if(/^(thigh|shin|foot|toe)/.test(n))jambe[i]+=w;else if(/^(head|neck)/.test(n))tete[i]+=w}
 const A=J('uarmL'),E=J('farmL'),H=J('handL'),D=J('f3AL'),D2=J('f3CL'),ua=E.clone().sub(A),ub=H.clone().sub(E),La=ua.length(),Lb=ub.length();ua.normalize();ub.normalize();const ud=D2.clone().sub(D).normalize(),ha=v(0,1,0).addScaledVector(ua,-ua.y).normalize(),hb=ha.clone().applyQuaternion(new T.Quaternion().setFromUnitVectors(ua,ub));
 /* tb : 0 épaule, 1 coude, 2 poignet */const tb=new Float32Array(NT),doigt=new Float32Array(NT),ab=new Float32Array(NT),p=v();
 for(let i=0;i<NT;i++){p.set(Math.abs(P[i*3]),P[i*3+1],P[i*3+2]);const a=p.clone().sub(A).dot(ua)/La,b=p.clone().sub(E).dot(ub)/Lb;tb[i]=a<1&&b<.25?Math.min(a,1+Math.max(0,b)):1+Math.max(0,b);doigt[i]=p.clone().sub(D).dot(ud);
  /* angle autour du bras : 0 dessus */const c=a<1?A.clone().addScaledVector(ua,a*La):E.clone().addScaledVector(ub,b*Lb),o=p.clone().sub(c),d=a<1?ua:ub,h=a<1?ha:hb,f=v().crossVectors(d,h);ab[i]=Math.atan2(o.dot(f),o.dot(h))}
 return B.me={P,N:B.N,Ns,bras,main,jambe,tete,tb,ab,doigt,La,Lb,hy,ky,ay,sy,sx,h:B.s=='h',taille:hy+.095}};
/* ---- La coque de tissu ---- */
const coque=(B,g)=>{const M=mesures(B),{P,N,Ns}=M,sd=new Float32Array(NT),off=new Float32Array(NT),mi=new Float32Array(NT),m=new Float32Array(NT);
 for(let i=0;i<NT;i++){const p=i*3;sd[i]=g.sdf(i,P[p],P[p+1],P[p+2]);if(sd[i]>-.035){off[i]=g.ecart(i,P[p],P[p+1],P[p+2]);mi[i]=g.mini?g.mini(i,P[p],P[p+1],P[p+2]):Math.min(off[i],.0035);m[i]=sm(-.035,-.012,sd[i])}}
 let q=P.slice();const pousse=()=>{for(let i=0;i<NT;i++){if(!(sd[i]>-.035))continue;const u=i*3,d=(q[u]-P[u])*N[u]+(q[u+1]-P[u+1])*N[u+1]+(q[u+2]-P[u+2])*N[u+2];if(d<mi[i])for(let k=0;k<3;k++)q[u+k]+=N[u+k]*(mi[i]-d)}};
 const n=g.lisse??10;for(let t=0;t<3;t++){for(let i=0;i<NT;i++)if(off[i]){const u=i*3,d=(q[u]-P[u])*Ns[u]+(q[u+1]-P[u+1])*Ns[u+1]+(q[u+2]-P[u+2])*Ns[u+2];if(d<off[i])for(let k=0;k<3;k++)q[u+k]+=Ns[u+k]*(off[i]-d)}q=laplace(q,m,.6,n);pousse()}
 if(g.tombe)tomber(M,q,sd,g.tombe);
 if(g.plis)for(let i=0;i<NT;i++)if(sd[i]>-.035){const u=i*3,d=g.plis(i,P[u],P[u+1],P[u+2],sd[i]);if(d)for(let k=0;k<3;k++)q[u+k]+=Ns[u+k]*d}
 /* deux jambes ne se traversent pas */for(let i=0;i<NT;i++)if(sd[i]>-.035&&M.jambe[i]>.5&&P[i*3+1]<M.hy-.05){const s=P[i*3]>0?1:-1,x=q[i*3]*s;if(x<.003)q[i*3]=.003*s}
 pousse();return{q,sd,M}};
/* Le tissu pend depuis la poitrine : plus bas, il ne rentre pas plus vite que la pente donnée. */
const tomber=(M,q,sd,{haut,bas,pente,evase=0,plis=0,nb=11})=>{const NA=72,dy=.010,NY=Math.ceil((haut-bas)/dy)+1,R=new Float32Array(NA*NY),zc=M.h?.012:.022,vu=new Uint8Array(NA*NY),ok=i=>sd[i]>-.035&&M.bras[i]<.35&&M.P[i*3+1]<=haut&&M.P[i*3+1]>=bas-dy;
 for(let i=0;i<NT;i++)if(ok(i)){const x=q[i*3],z=q[i*3+2]-zc,a=(Math.atan2(x,z)/(2*Math.PI)+1)%1*NA,y=(haut-M.P[i*3+1])/dy,r=Math.hypot(x,z);for(let A=0;A<2;A++)for(let Yy=0;Yy<2;Yy++){const c=(Math.floor(a)+A)%NA,l=Math.min(NY-1,Math.floor(y)+Yy);if(l<0)continue;const k=l*NA+c;if(r>R[k]){R[k]=r;vu[k]=1}}}
 for(let y=0;y<NY;y++)for(let a=0;a<NA;a++)if(!vu[y*NA+a]){let d=1;while(d<NA&&!vu[y*NA+(a+d)%NA]&&!vu[y*NA+(a-d+NA*2)%NA])d++;R[y*NA+a]=Math.max(R[y*NA+(a+d)%NA]||0,R[y*NA+(a-d+NA*2)%NA]||0)}
 const flou=l=>{for(let t=0;t<3;t++){const c=R.slice(l*NA,l*NA+NA);for(let a=0;a<NA;a++)R[l*NA+a]=(c[(a+NA-1)%NA]+2*c[a]+c[(a+1)%NA])/4}};
 for(let y=0;y<NY;y++){if(y)for(let a=0;a<NA;a++)R[y*NA+a]=Math.max(R[y*NA+a],R[(y-1)*NA+a]-pente*dy);flou(y)}
 for(let i=0;i<NT;i++)if(ok(i)){const u=i*3,x=q[u],z=q[u+2]-zc,t=(haut-M.P[u+1])/(haut-bas),w=sm(0,.12,t),a=(Math.atan2(x,z)/(2*Math.PI)+1)%1*NA,y=cl((haut-M.P[u+1])/dy,0,NY-1.001),a0=Math.floor(a)%NA,y0=Math.floor(y),fa=a-Math.floor(a),fy=y-y0,g=(l,c)=>R[l*NA+c%NA];
  const r=Math.hypot(x,z),th=a/NA*2*Math.PI;let r2=li(li(g(y0,a0),g(y0,a0+1),fa),li(g(y0+1,a0),g(y0+1,a0+1),fa),fy);r2+=evase*t*t+plis*t*Math.sin(th*nb+2.2*bruit(th*1.6,M.P[u+1]*4,3.3)+M.P[u+1]*3)*(.6+.4*bruit(th*2.3,7,M.P[u+1]*5));const k=r2>r?li(1,r2/r,w):1;q[u]=x*k;q[u+2]=z*k+zc}};
/* ---- Matière du tissu ---- */
const BRUIT='float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}';
const BOSSE='{vec3 vx=dFdx(-vViewPosition),vy=dFdy(-vViewPosition),R1=cross(vy,normal),R2=cross(normal,vx);float de=dot(vx,R1);vec3 gr=sign(de)*(dFdx(por)*R1+dFdy(por)*R2);normal=normalize(abs(de)*normal-gr);}';
/* c1 principale, c2 secondaire ; vB.x distance au bord, vB.y zone de la couleur 2, vB.z passepoil, vB.w brillance ; motif : devant à gauche, dos à droite */
const tissu=(c1,c2,o={})=>{const m=new T.MeshStandardMaterial({color:'#fff',roughness:o.rug??.92,metalness:o.metal||0,skinning:true,side:T.DoubleSide,envMapIntensity:o.env??.55}),u=m.userData.u={c1:{value:lin(c1)},c2:{value:lin(c2)},c3:{value:lin(o.c3||c2)},mo:{value:o.motif||null},uM:{value:o.motif?1:0},uF:{value:o.froisse??1},uCo:{value:o.cote??0},uY:{value:new T.Vector4(...(o.cadre||[0,1,0,1]))},uL:{value:o.lustre??0},uTr:{value:new T.Vector2(...(o.rayure||[0,-1]))}};
 m.onBeforeCompile=q=>{Object.assign(q.uniforms,u);q.vertexShader='attribute vec4 aB;attribute vec3 aR;attribute float aD;varying vec4 vB;varying vec3 vR;varying float vD;\n'+q.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvB=aB;vR=aR;vD=aD;');
 q.fragmentShader='varying vec4 vB;varying vec3 vR;varying float vD;uniform vec3 c1,c2,c3;uniform sampler2D mo;uniform float uM,uF,uCo,uL;uniform vec4 uY;uniform vec2 uTr;'+BRUIT+'\n'+q.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
 if(vB.x<0.)discard;float fw=fwidth(vB.y)+1e-5;vec3 b=mix(c1,c2,smoothstep(-fw,fw,vB.y));float f3=fwidth(vB.z)+1e-5,d3=abs(abs(vB.z)-uTr.x)-uTr.y;if(f3<.02)b=mix(b,c3,smoothstep(f3*.7,-f3*.7,d3));
 if(uM>.5){vec2 uv=vec2((vR.x-uY.x)/(uY.y-uY.x),(vR.y-uY.z)/(uY.w-uY.z));if(uv.x>0.&&uv.x<1.&&uv.y>0.&&uv.y<1.){vec4 t=texture2D(mo,vec2(vD>0.?uv.x*.5:1.-uv.x*.5,uv.y));t.rgb=pow(t.rgb,vec3(2.2));b=mix(b,t.rgb,t.a);}}
 // Double surpiqûre, filtrée à distance pour éviter le crénelage.
 float fx=max(.0001,fwidth(vB.x)),co=min(abs(vB.x-.0045),abs(vB.x-.0085));
 float fil=(1.-smoothstep(.0002,.0009+fx*.55,co))*(1.-smoothstep(.001,.004,fx));
 b*=1.-.17*fil;b*=mix(.62,1.,smoothstep(0.,.0032,vB.x));
 float maille=dot(vR,vec3(1.,1.,.65))*2450.;
 b*=1.+.052*sin(maille)*(1.-smoothstep(1.,3.,fwidth(maille)));
 float grain=n3(vR*900.);b*=.95+.10*mix(.5,grain,clamp(1.5-fwidth(vR.y)*700.,0.,1.));b*=1.-.10*smoothstep(.45,.85,n3(vR*vec3(16.,9.,16.)+3.))*uF;
 if(!gl_FrontFacing)b*=.42;diffuseColor.rgb=b;`)
 .replace('#include <normal_fragment_maps>','{float px=fwidth(vR.y)+1e-6;float por=n3(vR*vec3(26.,15.,26.))*.0042*uF+n3(vR*vec3(70.,38.,70.)+5.)*.0011*uF+n3(vR*700.)*.00011*clamp(1.4-px*700.*.6,0.,1.);if(uCo>0.){float r=smoothstep(uCo,uCo-.002,vB.x)*clamp(1.5-px*260.,0.,1.);por+=r*.0009*sin(atan(vR.x,vR.z)*(vR.x*vR.x+vR.z*vR.z>.02?210.:70.));}por+=fil*.00014;'+BOSSE+'}')
 .replace('#include <emissivemap_fragment>','float fr=pow(1.-saturate(dot(normalize(vViewPosition),normal)),2.5);totalEmissiveRadiance+=diffuseColor.rgb*fr*(.10+uL);')};m.customProgramCacheKey=()=>'tissu1';return m};
const profondeur=()=>{const m=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,skinning:true,side:T.DoubleSide});m.onBeforeCompile=q=>{q.vertexShader='attribute vec4 aB;varying float vX;\n'+q.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvX=aB.x;');q.fragmentShader='varying float vX;\n'+q.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\nif(vX<0.)discard;')};m.customProgramCacheKey=()=>'tissuP';return m};let PROF=null;
/* La maille : seulement les triangles utiles, attachée au squelette du corps. */
const maille=(B,{q,sd,M},g,m)=>{const gn=new T.BufferGeometry();gn.setAttribute('position',new T.BufferAttribute(q,3));gn.setIndex(new T.BufferAttribute(idx,1));gn.computeVertexNormals();const n=gn.attributes.normal.array,aB=new Float32Array(NT*4),aD=new Float32Array(NT);
 for(let i=0;i<NT;i++){const u=i*3,x=M.P[u],y=M.P[u+1],z=M.P[u+2],s=sd[i]>-.04;aB[i*4]=Math.max(-.03,sd[i]);aB[i*4+1]=s&&g.zone?cl(g.zone(i,x,y,z,sd[i]),-.1,.1):-.1;aB[i*4+2]=s&&g.trait?cl(g.trait(i,x,y,z,sd[i]),-.1,.1):.1;aD[i]=M.Ns[u+2]}
 const o=new T.BufferGeometry(),A=(k,a,c)=>o.setAttribute(k,new T.BufferAttribute(a,c)),ix=[];for(let i=0;i<idr.length;i+=3)if(sd[mp[idr[i]]]>-.004||sd[mp[idr[i+1]]]>-.004||sd[mp[idr[i+2]]]>-.004)ix.push(idr[i],idr[i+1],idr[i+2]);
 A('position',spread(q,3),3);A('normal',spread(n,3),3);A('uv',K.UV,2);A('skinIndex',K.SIr,4);A('skinWeight',K.SWr,4);A('aB',spread(aB,4),4);A('aR',spread(M.P,3),3);A('aD',spread(aD,1),1);o.setIndex(ix);
 const h=new T.SkinnedMesh(o,m);h.bind(B.m.skeleton,B.m.bindMatrix);h.frustumCulled=false;h.castShadow=h.receiveShadow=true;h.customDepthMaterial=PROF??=profondeur();h.userData.sd=sd;return h};
/* ---- Formes communes ---- */
/* encolure : hauteur du bord autour du cou, selon devant, côté, dos */
const col=(M,av,k=1)=>{const rx=(M.h?.072:.060)*k,rz=(M.h?.098:.084)*k,zc=M.h?.014:.012;return(x,y,z)=>Math.min(M.sy+(M.h?.112:.100)-y,Math.max((Math.hypot(x/rx,(z-zc)/(z>zc?rz:rx))-1)*rx,(z>0?M.sy+av+x*x*9:M.sy+.022)-y))};
const debard=(M,k=0)=>{/* le débardeur : encolure et emmanchures en ellipses */const h=M.h,pro=h?.125:.105,dos=h?.080:.075,enc=h?.080:.074,emm=(h?.074:.068)+k,lar=M.sx+.014-k*.2;return(x,y,z)=>{const ax=Math.abs(x),d=z>-.01?pro:dos,a=(Math.hypot(ax/enc,(y-M.sy-.060)/d)-1)*Math.min(enc,d)*.9,b=(Math.hypot((ax-M.sx-.030)/emm,(y-M.sy+.018)/.112)-1)*emm*.9;return Math.min(a,b,M.sy+.11-y,lar-ax)}};
const manche=(M,i,len)=>M.bras[i]<.5?1:len<1?(len-M.tb[i])*M.La:M.tb[i]<1?1:(len-M.tb[i])*M.Lb;
/* plis d'un tissu souple : obliques sur le buste, en travers au coude et au genou */
const drape=(k)=>(i,x,y,z,s)=>k*(bruit(x*13+y*7,y*16,z*13)*.6+bruit(x*30+y*18,y*30,z*30)*.35)*sm(0,.03,s);
/* ---- Le vestiaire ---- */
const HAUT={
 debardeur:(M,b)=>{const f=debard(M),bas=M.hy+.012;return{sdf:(i,x,y,z)=>Math.min(f(x,y,z),y-bas),ecart:(i,x,y)=>.0045+.004*sm(M.hy+.16,M.hy,y),mini:(i,x,y)=>.0032+b(y),lisse:7,tombe:{haut:M.sy-.13,bas,pente:M.h?.26:.40,plis:.0012},rayure:[0,.007],trait:(i,x,y,z,s)=>s,plis:drape(.0016)}},
 tshirt:(M,b,sport=false)=>{
  const c=col(M,.026),bas=M.hy-.022,L=M.h?.58:.52;
  const coupe={sdf:(i,x,y,z)=>Math.min(c(x,y,z),y-bas,manche(M,i,L)),ecart:(i,x,y)=>M.bras[i]>.4?.010+.012*sm(.1,L,M.tb[i]):.0085,mini:(i,x,y)=>.0045+b(y),lisse:9,tombe:{haut:M.sy-.11,bas,pente:M.h?.13:.22,plis:.0045,evase:.004},zone:(i,x,y,z,s)=>.013-c(x,y,z),plis:drape(.0034)};
  if(!sport)return coupe;
  // Manches raglan. La couture et les bords suivent la maille au repos, même quand le bras se lève.
  const raglan=(i,x,y)=>Math.abs(x)-M.sx*.49-.52*(M.sy+.08-y);
  const bord=(i,x,y,z,s)=>Math.min(s-.009,c(x,y,z)-.017);
  const plis=drape(.004);
  return {...coupe,
   ecart:(i,x,y)=>M.bras[i]>.4?.009+.009*sm(.1,L,M.tb[i]):.012,
   tombe:{...coupe.tombe,plis:.008,evase:.007},
   zone:(i,x,y,z,s)=>Math.max(-bord(i,x,y,z,s),raglan(i,x,y)),
   trait:(i,x,y,z,s)=>Math.min(bord(i,x,y,z,s),Math.abs(raglan(i,x,y))+.001),
   rayure:[0,.0022],
   plis:(i,x,y,z,s)=>{
    const h=y-bas, ourlet=.0025*sm(.018,.006,s);
    const taille=sm(.02,.06,h)*sm(.24,.08,h)*(1-M.bras[i]);
    return ourlet+plis(i,x,y,z,s)+taille*.0058*Math.sin(h*101+3*Math.sin(13*x+8*z));
   }};
 },
 manches:(M,b)=>{const c=col(M,.036,.96),bas=M.hy-.012;return{sdf:(i,x,y,z)=>Math.min(c(x,y,z),y-bas,manche(M,i,1.94)),ecart:(i,x,y)=>M.bras[i]>.4?.0055:.0052,mini:(i,x,y)=>.0035+b(y),lisse:8,tombe:{haut:M.sy-.12,bas,pente:M.h?.24:.36,plis:.0018},zone:(i,x,y,z,s)=>Math.max(.013-c(x,y,z),M.bras[i]>.3?.018-manche(M,i,1.94):-1),rayure:[0,.0035],trait:(i,x,y,z)=>M.bras[i]>.4?M.ab[i]*.04:.1,plis:(i,x,y,z,s)=>drape(.0022)(i,x,y,z,s)+(M.bras[i]>.5?.0016*Math.sin(M.tb[i]*46+2*bruit(x*20,y*20,z*20))*sm(.7,.95,M.tb[i])*(1-sm(1.1,1.35,M.tb[i])):0)}},
 basket:(M,b)=>{const f=debard(M,.010),bas=M.hy-.060;return{sdf:(i,x,y,z)=>Math.min(f(x,y,z),y-bas),ecart:(i,x,y)=>.011,mini:(i,x,y)=>.006+b(y),lisse:12,tombe:{haut:M.sy-.12,bas,pente:M.h?.05:.10,plis:.0075,evase:.010,nb:9},zone:(i,x,y,z,s)=>Math.max(.013-Math.min(f(x,y,z)),/* bandes de côté */y<M.sy-.10?Math.abs(x)-(M.h?.118:.100)-.02*sm(M.sy-.35,M.sy-.1,y):-1),plis:drape(.0042)}},
 foot:(M,b)=>{const c=col(M,.004,1.04),bas=M.hy-.035,L=.60;return{sdf:(i,x,y,z)=>Math.min(c(x,y,z),y-bas,manche(M,i,L)),ecart:(i,x,y)=>M.bras[i]>.4?.010+.013*sm(.1,L,M.tb[i]):.0095,mini:(i,x,y)=>.0045+b(y),lisse:9,tombe:{haut:M.sy-.11,bas,pente:M.h?.10:.19,plis:.005,evase:.005},zone:(i,x,y,z,s)=>Math.max(.014-c(x,y,z),Math.abs(x)-(M.sx-.014)),rayure:[0,.004],trait:(i,x,y,z)=>M.bras[i]>.5?manche(M,i,L)-.022:.1,plis:drape(.0036)}},
 velo:(M,b)=>{const c=col(M,.050,.94),bas=M.hy+.010,L=.80;return{sdf:(i,x,y,z)=>Math.min(c(x,y,z),y-bas,manche(M,i,L)),ecart:()=>.0040,mini:(i,x,y)=>.0030+b(y),lisse:7,tombe:{haut:M.sy-.13,bas,pente:M.h?.34:.46,plis:.0008},zone:(i,x,y,z,s)=>Math.max(M.bras[i]>.3?.030-manche(M,i,L):-1,.020-c(x,y,z)),plis:drape(.0012)}},
 veste:(M,b)=>{const c=col(M,.026,1.02),bas=M.hy-.004;return{sdf:(i,x,y,z)=>Math.min(c(x,y,z),y-bas,manche(M,i,1.96)),ecart:(i,x,y)=>M.bras[i]>.4?.0125+.004*sm(.2,.9,M.tb[i])-.007*sm(1.80,1.93,M.tb[i]):.0125,mini:(i,x,y)=>.006+b(y),lisse:12,tombe:{haut:M.sy-.11,bas,pente:M.h?.10:.17,plis:.0055,evase:.002},zone:(i,x,y,z,s)=>Math.max(M.bras[i]>.3?.026-manche(M,i,1.96):-1,M.bras[i]<.3?.032-(y-bas):-1),rayure:[.007,.0022],trait:(i,x,y,z)=>M.bras[i]>.10&&manche(M,i,1.96)>.03?(M.ab[i]-.1)*.05:.1,plis:(i,x,y,z,s)=>drape(.0050)(i,x,y,z,s)+(M.bras[i]>.5?.0042*Math.sin(M.tb[i]*34+3*bruit(x*16,y*16,z*16))*(.35+.65*sm(.75,.95,M.tb[i])*(1-sm(1.15,1.5,M.tb[i]))):.004*Math.sin(y*95+3*bruit(x*9,y*5,z*9))*(1-sm(bas+.03,bas+.11,y))*sm(bas+.02,bas+.045,y))}},
 sweat:(M,b)=>{const c=col(M,.022,1.06),bas=M.hy-.030;return{sdf:(i,x,y,z)=>Math.min(c(x,y,z),y-bas,manche(M,i,1.97)),ecart:(i,x,y)=>M.bras[i]>.4?.0185+.005*sm(.2,.9,M.tb[i])-.013*sm(1.76,1.90,M.tb[i]):.0175,mini:(i,x,y)=>.008+b(y),lisse:16,tombe:{haut:M.sy-.10,bas,pente:M.h?.04:.09,plis:.007},zone:(i,x,y,z,s)=>-.1,plis:(i,x,y,z,s)=>drape(.0075)(i,x,y,z,s)+(M.bras[i]>.5?.0065*Math.sin(M.tb[i]*27+3*bruit(x*14,y*14,z*14))*(.4+.6*sm(.7,.95,M.tb[i])*(1-sm(1.15,1.6,M.tb[i])))*(1-sm(1.80,1.88,M.tb[i])):-.010*(1-sm(bas+.022,bas+.060,y))+.0055*Math.sin(y*80+3*bruit(x*9,y*5,z*9))*(1-sm(bas+.05,bas+.16,y))*sm(bas+.03,bas+.06,y))}},
};
const cuisse=M=>y=>cl((M.hy-y)/(M.hy-M.ky));
const BAS={
 short:M=>{const t=.52,by=M.hy-(M.hy-M.ky)*t;return{sdf:(i,x,y)=>M.bras[i]>.4?-1:Math.min(M.taille-y,y-by),ecart:(i,x,y)=>.0060+.015*sm(M.hy+.02,by,y),mini:()=>.004,lisse:10,zone:(i,x,y)=>y>M.taille-.032?.01:-1,rayure:[0,.0045],trait:(i,x,y,z)=>y<M.taille-.03&&Math.abs(x)>.09?z-.004-.02*sm(M.hy,by,y):.1,plis:(i,x,y,z,s)=>drape(.0032)(i,x,y,z,s)+.0045*sm(M.hy,by,y)*Math.sin(Math.atan2(Math.abs(x)-M.sx*.62,z)*5+2*bruit(x*8,y*9,z*8))}},
 legging:M=>({sdf:(i,x,y)=>M.bras[i]>.4?-1:Math.min(M.taille+.004-y,y-M.ay-.045),ecart:()=>.0030,mini:()=>.0024,lisse:5,zone:(i,x,y,z)=>Math.max(y>M.taille-.040?.01:-1,/* panneau de côté */y<M.ky+.02?(Math.abs(x)-(M.h?.150:.135)-.10*Math.max(0,y-M.ky+.12))*.8:-1),trait:()=>.1,plis:(i,x,y,z,s)=>.0014*Math.sin((y-M.ky)*150)*(1-sm(.0,.07,Math.abs(y-M.ky)))*(z<.02?1:.2)+.0014*Math.sin((y-M.ay)*170)*(1-sm(M.ay+.06,M.ay+.13,y))}),
 jogging:M=>{const by=M.ay+.030;return{sdf:(i,x,y)=>M.bras[i]>.4?-1:Math.min(M.taille-y,y-by),ecart:(i,x,y)=>.0085+.012*sm(M.hy+.02,M.hy-.16,y)+.006*sm(M.ky,M.ky-.16,y)-.021*(1-sm(by+.035,by+.085,y)),mini:()=>.0045,lisse:14,zone:(i,x,y)=>y>M.taille-.034||y<by+.040?.01:-1,rayure:[0,.0065],trait:(i,x,y,z)=>y<M.taille-.03&&y>by+.04&&Math.abs(x)>.085?z-.006-(M.ky-y)*.03:.1,plis:(i,x,y,z,s)=>drape(.0058)(i,x,y,z,s)+.0062*Math.sin((y-M.ky)*62+2.6*bruit(x*11,y*8,z*11))*(.25+.75*(1-sm(.02,.14,Math.abs(y-M.ky-.01))))*sm(by+.04,by+.09,y)*(1-sm(M.hy-.08,M.hy+.02,y))+.0085*Math.sin((y-by)*78+3*bruit(x*9,y*6,z*9))*sm(by+.042,by+.06,y)*(1-sm(by+.09,by+.20,y))+.004*Math.sin((M.hy-y)*70+Math.abs(x)*30)*(z>.02?1:.3)*(1-sm(.02,.11,Math.abs(y-M.hy+.05)))}},
 basket:M=>{const by=M.ky+.022;return{sdf:(i,x,y)=>M.bras[i]>.4?-1:Math.min(M.taille-y,y-by),ecart:(i,x,y)=>.0100+.026*sm(M.hy+.03,by+.05,y),mini:()=>.005,lisse:14,zone:(i,x,y,z,s)=>Math.max(y>M.taille-.036?.01:-1,s<.03&&y<M.hy?.014-s:-1,y<M.taille-.03?.030+.018*sm(M.hy,by,y)-Math.abs(z-.012)-(Math.abs(x)>.10?0:1):-1),plis:(i,x,y,z,s)=>drape(.005)(i,x,y,z,s)+.0085*sm(M.hy-.02,by,y)*Math.sin(Math.atan2(Math.abs(x)-.115,z)*5+2.2*bruit(x*7,y*8,z*7))}},
};
/* ce que le bas occupe déjà à la taille : le haut passe par-dessus */
const DESSOUS={short:.0045,legging:.003,jogging:.0085,basket:.0085};
/* ---- Dessins posés à plat sur le tissu ---- */
const dessin=(f)=>{const c=document.createElement('canvas');c.width=2048;c.height=1024;const g=c.getContext('2d');f(g);const t=new T.CanvasTexture(c);t.anisotropy=8;return t};
const chiffre=(g,t,x,y,h,c,bord)=>{g.font=`800 ${h}px Inter, Arial, sans-serif`;g.textAlign='center';g.textBaseline='middle';if(bord){g.lineJoin='round';g.lineWidth=h*.12;g.strokeStyle=bord;g.strokeText(t,x,y)}g.fillStyle=c;g.fillText(t,x,y)};
const CLAIR=c=>{const k=lin(c);return k.r*.3+k.g*.6+k.b*.1>.35};
/* x : 0 à 1024 devant, 1024 à 2048 dos ; l'image du dos est déjà retournée. Hauteur : épaule en haut, ourlet en bas. */
const MOTIF={
 tshirt:()=>null,manches:()=>null,debardeur:()=>null,
 logo:(c,d,im)=>dessin(g=>{if(im)g.drawImage(im,512-265,300,530,143)}),
 basket:(c,d)=>dessin(g=>{chiffre(g,'7',512,430,250,d,CLAIR(d)?'#0b1a28':'#f4f7f8');chiffre(g,'7',1536,440,380,d,CLAIR(d)?'#0b1a28':'#f4f7f8')}),
 foot:(c,d)=>dessin(g=>{for(const X of[512,1536]){g.save();g.beginPath();g.rect(X-512,0,1024,1024);g.clip();g.globalAlpha=.9;g.fillStyle=d;for(const x of[-2,-1,0,1,2])g.fillRect(X+x*118-20,0,40,1024);g.restore()}g.fillStyle=c;g.globalAlpha=1;g.beginPath();g.ellipse(1536,430,170,190,0,0,7);g.fill();chiffre(g,'10',1536,440,300,d,CLAIR(d)?'#0b1a28':'#f4f7f8')}),
 velo:(c,d)=>dessin(g=>{for(const X of[512,1536]){g.save();g.beginPath();g.rect(X-512,0,1024,1024);g.clip();g.fillStyle=d;g.beginPath();g.moveTo(X-512,470);g.lineTo(X+512,320);g.lineTo(X+512,480);g.lineTo(X-512,630);g.fill();g.globalAlpha=.55;g.beginPath();g.moveTo(X-512,670);g.lineTo(X+512,520);g.lineTo(X+512,560);g.lineTo(X-512,710);g.fill();g.restore()}g.strokeStyle='#0b1a28';g.globalAlpha=.75;g.lineWidth=7;g.beginPath();g.moveTo(512,60);g.lineTo(512,1024);g.stroke();g.globalAlpha=1;g.fillStyle='#dfe8ee';g.fillRect(505,170,14,34);g.globalAlpha=.6;g.lineWidth=5;g.strokeRect(1270,800,532,200);g.beginPath();g.moveTo(1447,800);g.lineTo(1447,1000);g.moveTo(1625,800);g.lineTo(1625,1000);g.stroke()}),
 veste:()=>dessin(g=>{
  const bande=(x,y,l,h,c)=>{g.fillStyle=c;g.fillRect(x,y,l,h)};
  const zip=(x,y,longueur,angle,largeur)=>{
   g.save();g.translate(x,y);g.rotate(angle);
   bande(-largeur/2,0,largeur,longueur,'#0a1623');
   bande(-2,0,4,longueur,'#657583');
   for(let j=4;j<longueur;j+=7)bande(-4,j,8,3,'#bac9cf');
   bande(-7,1,14,17,'#bfccd0');bande(-5,7,10,41,'#152535');bande(-5,37,10,11,'#42dbce');
   g.restore();
  };
  zip(512,93,900,0,27);
  for(const s of [-1,1]){
   zip(512+s*161,635,212,-s*.39,20);
   g.strokeStyle='#09172588';g.lineWidth=5;g.beginPath();g.moveTo(512+s*118,83);
   g.quadraticCurveTo(512+s*280,240,512+s*292,374);g.stroke();
  }
 }),
 sweat:(c,d)=>dessin(g=>{g.globalAlpha=.5;g.strokeStyle='#08131d';g.lineWidth=6;g.beginPath();g.moveTo(385,690);g.lineTo(639,690);g.lineTo(705,890);g.lineTo(319,890);g.closePath();g.stroke();g.globalAlpha=.16;g.fillStyle='#08131d';g.fill()}),
};
F.tenue={mesures,coque,maille,tissu,HAUT,BAS,DESSOUS,MOTIF,bruit,laplace,lin,sm,cl,li,BRUIT,BOSSE,CLAIR};
})();
