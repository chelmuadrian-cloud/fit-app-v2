/* Habiller une personne : teint, coiffure, habits, chaussures, accessoires et matériel posé à côté. Tout est décrit par un petit objet « look ». */
(()=>{
const T=THREE,F=Fit3D,{v,bi,pmat,uni,surf}=F,E=F.tenue,{lin,sm,cl,li,bruit,mesures}=E,{Bx,Cy,Gr,G,Lat,mats}=Salle,{NT,mp}=surf,R90=Math.PI/2;
const mt=(c,r=.7,m=0)=>new T.MeshStandardMaterial({color:lin(c),roughness:r,metalness:m,envMapIntensity:.7});
/* ---- Couleurs proposées ---- */
const PEAU=['#c6a38a','#bd9174','#b5815f','#ad724e','#9f613c','#8c4f30','#773f26','#60321f','#4a2718','#391e14'];
const CHEVEUX={noir:'#1d1a19',chatain:'#4a3022',brun:'#6d4527',roux:'#a4491d',blond:'#c89b55',platine:'#e6d7b4',gris:'#9aa0a5',turquoise:'#1fa7a0'};
const TISSUS={noir:'#171c22',blanc:'#eef2f4',marine:'#17406e',turquoise:'#22b8b0',vert:'#2f9e57',jaune:'#f4c21b',rouge:'#cf3530',violet:'#7a4fd0',or:'#e0a21c'};
/* la couleur qui accompagne chaque couleur */
const AVEC={noir:'turquoise',blanc:'marine',marine:'blanc',turquoise:'blanc',vert:'blanc',jaune:'noir',rouge:'blanc',violet:'jaune',or:'noir'};
const COIFFURES={h:['court','brosse','meche','rase','afro','chignon'],f:['queue','long','chignon','tresse','carre','frange','court','afro']};
/* ---- Attacher un objet dessiné autour du corps au repos ---- */
const attache=(B,o,os)=>{const g=new T.Group(),j=B.J[bi[os]];o.position.sub(j);g.add(o);return[g,()=>{const b=B.b[bi[os]];g.position.copy(b.position);g.quaternion.copy(b.quaternion);g.scale.copy(b.scale)}]};
/* ---- Cheveux ---- */
const dec=(s,A)=>{const b=atob(s),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return A?new A(u.buffer):u};
const BASE=()=>(window.FIT3D_BASE||'')+'cheveux/',tl=new T.TextureLoader(),TX={},tex=n=>TX[n]??=new Promise((ok,ko)=>tl.load(BASE()+n,t=>{t.encoding=T.sRGBEncoding;t.anisotropy=8;t.flipY=true;ok(t)},undefined,ko)),GEO={};
const LIVRES={'h-court':['cheveux','court-h.webp'],'f-queue':['cheveux','queue-f.webp']};
/* couvre-chef : les cheveux au-dessus de son bord ne dépassent pas */
const matCheveux=(t,coupe)=>{
 const m=new T.MeshStandardMaterial({map:t,alphaTest:.25,side:T.DoubleSide,roughness:.62,envMapIntensity:.34,skinning:true});
 const u=m.userData.u={uCh:{value:new T.Vector4(0,0,0,9)}};
 m.onBeforeCompile=q=>{
  Object.assign(q.uniforms,u);
  q.vertexShader='varying vec3 vR;\n'+q.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvR=position;');
  q.fragmentShader=E.BRUIT+'\nvarying vec3 vR;uniform vec4 uCh;\n'+q.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
   if(dot(vR,uCh.xyz)>uCh.w)discard;
   // Le relief suit les mèches de la texture. Pas de rayures fixes sur le front.
   float detail=1.-smoothstep(.00045,.004,length(fwidth(vR)));
   float fibre=n3(vec3(vR.x*535.+sin(98.*vR.y+35.*vR.z)*2.,vR.y*86.,vR.z*120.));
   // Mèches courbes sur la coupe courte, tirées vers l'attache sur la queue.
   float phase=${coupe==='h-court'?'vR.x*680.+sin(vR.z*72.+vR.x*45.)*4.+vR.y*158.':coupe==='f-queue'?'atan(vR.x,vR.y-1.50)*63.+vR.z*34.+sin(vR.z*28.+vR.x*98.)*1.3':'vR.x*516.+vR.z*52.'};
   float relief=sin(phase+fibre*2.)+.71*sin(phase*2.2+fibre);
   float fin=1.-smoothstep(.8,3.,fwidth(phase));
   float lumiere=1.+.17*fin*relief;
   float meche=dot(diffuseColor.rgb,vec3(.30,.59,.11))/max(.0001,dot(diffuse,vec3(.30,.59,.11)));
   float fil=clamp(.95+1.36*(meche-.32)+detail*(fibre-.5)*.53,.41,1.70);
   diffuseColor.rgb*=fil*lumiere;
  `).replace('#include <tonemapping_fragment>',`
   gl_FragColor.a=1.;
   vec3 teinte=diffuse/max(.025,max(diffuse.r,max(diffuse.g,diffuse.b)));
   float contrejour=1.-abs(dot(normalize(vViewPosition),normalize(vNormal)));
   vec3 bord=teinte*vec3(.115,.090,.07)*contrejour*contrejour*min(1.,fil)*lumiere;
   vec3 reflet=min(gl_FragColor.rgb,diffuseColor.rgb*2.5+.018);
   gl_FragColor.rgb=mix(reflet,teinte*dot(reflet,vec3(.35,.50,.15)),.22)+bord;
   #include <tonemapping_fragment>`);
 };m.customProgramCacheKey=()=>'chev3'+(coupe||'');return m
};
const coiffure=async(B,style)=>{const s=B.s;if(!COIFFURES[s].includes(style))style=COIFFURES[s][0];const k=s+'-'+style;B.coif??={};if(B.coif[k])return B.coif[k];
 if(LIVRES[k]){const o=B.px.cheveux,q=new T.SkinnedMesh(o.geometry,matCheveux(await tex(LIVRES[k][1]),k));q.material.map.flipY=o.material.map.flipY;q.material.map.needsUpdate=true;q.bind(B.m.skeleton,B.m.bindMatrix);return B.coif[k]=finir(q)}
 const d=await(GEO[k]??=fetch(BASE()+k+'.json').then(r=>{if(!r.ok)throw new Error('coiffure');return r.json()})),g=new T.BufferGeometry(),p=Float32Array.from(dec(d.p,Int16Array),x=>x/16000),n=p.length/3,si=new Uint8Array(n*4),sw=new Uint8Array(n*4),c=d.c&&dec(d.c);
 for(let i=0;i<n;i++){si[i*4]=bi.head;si[i*4+1]=bi.chest;sw[i*4+1]=c?c[i]:0;sw[i*4]=255-sw[i*4+1]}
 g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('uv',new T.BufferAttribute(Float32Array.from(dec(d.u,Uint16Array),x=>x/65535),2));g.setIndex(new T.BufferAttribute(dec(d.i,Uint16Array),1));g.computeVertexNormals();g.setAttribute('skinIndex',new T.BufferAttribute(si,4));g.setAttribute('skinWeight',new T.BufferAttribute(sw,4,true));
 const q=new T.SkinnedMesh(g,matCheveux(await tex(d.t)));q.bind(B.m.skeleton,B.m.bindMatrix);return B.coif[k]=finir(q)};
const finir=q=>{q.frustumCulled=false;q.castShadow=q.receiveShadow=true;const m=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,skinning:true,map:q.material.map,alphaTest:.42});q.customDepthMaterial=m;return q};
/* ---- Chaussures : la forme livrée, peinte par zones ---- */
/* Chaussures colorées. Les zones utilisent les coordonnées du pied au repos :
   la semelle et les lacets se plient avec les orteils, en un seul dessin. */
const MAILLE_SPORT=`
 float t=vR.z-FZ,x=abs(vR.x)-FX-t*PENTE,h=vR.y;
 float u=abs(x),w=max(.0003,fwidth(h)*.7),a=max(.0003,fwidth(x)*.7);
 float s=.031+.007*smoothstep(.12,.19,t)+.007*(1.-smoothstep(-.05,.07,t));
 float haut=h-s;
 vec3 sombre=vec3(.006,.013,.023),accent=c1*.74;
 float grain=n3(vR*vec3(520.,340.,410.));
 vec3 b=mix(sombre,c1,.036)*(.55+.90*grain);
 // Renfort arrière et empiècement latéral, avec un liseré.
 float d=h-.048+.023*sin((t-.023)*22.);
 float flanc=smoothstep(.021,.034,u)*(1.-smoothstep(.116,.146,t));
 float panneau=flanc*(1.-smoothstep(-w,w,d));
 b=mix(b,accent,panneau*.74);
 b=mix(b,c3,.68*flanc*(1.-smoothstep(.0006,.0016+w,abs(d-.003))));
 float talon=1.-smoothstep(-.045,-.031,t-.35*(h-.05));
 b=mix(b,accent,talon*.8);
 // Languette et cinq paires de lacets croisés. Les détails fins s'effacent à distance.
 float languette=smoothstep(.029,.045,t)*(1.-smoothstep(.129,.145,t))*smoothstep(.006,.014,haut);
 b=mix(b,sombre*.52,languette*(1.-smoothstep(.017,.026,u)));
 float lacet=min(abs(fract(51.*t+12.*x)-.5),abs(fract(51.*t-12.*x)-.5));
 float corde=languette*(1.-smoothstep(.020,.024+a,u));
 float bord=min(.18,a*24.);
 b*=1.-.55*corde*(1.-smoothstep(.13,.23+bord,lacet));
 b=mix(b,accent*1.3,corde*(1.-smoothstep(.065,.135+bord,lacet)));
 // Semelle en mousse, rainure oblique et patins en gomme.
 vec3 mousse=c3*.89;
 float rainure=abs(haut+.007+.002*sin(t*48.));
 mousse*=1.-.42*(1.-smoothstep(.0006,.0013+w,rainure));
 mousse*=1.-.23*step(.76,fract((t+h*.48)*64.))*(1.-smoothstep(.010,.021,h));
 b=mix(b,mousse,1.-smoothstep(-w,w,haut));
 b*=1.-.47*(1.-smoothstep(.0007,.002+w,abs(haut)));
 b=mix(b,sombre,1.-smoothstep(.006-w,.006+w,h));
 float col=smoothstep(.080,.096,h)*(1.-smoothstep(.038,.062,t));
 b=mix(b,sombre,col);
 if(!gl_FrontFacing)b=sombre*.5;
 diffuseColor.rgb=b;`;
const matSoulier=(c1,c2,c3,sport)=>{const m=new T.MeshStandardMaterial({color:'#fff',roughness:.62,side:T.DoubleSide,skinning:true,envMapIntensity:.6}),u={c1:{value:lin(c1)},c2:{value:lin(c2)},c3:{value:lin(c3)}};
 m.onBeforeCompile=q=>{Object.assign(q.uniforms,u);q.vertexShader='varying vec3 vR;\n'+q.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvR=position;');
 q.fragmentShader='varying vec3 vR;uniform vec3 c1,c2,c3;'+E.BRUIT+'\n'+q.fragmentShader.replace('#include <map_fragment>',sport?MAILLE_SPORT:`#include <map_fragment>
 float z=vR.z,y=vR.y,px=abs(vR.x)-(FX+(z-FZ)*PENTE),w=fwidth(y)+1e-5;vec3 b=c1;
 float s=.0225+.012*smoothstep(FZ+.13,FZ+.21,z)+.004*smoothstep(FZ+.02,FZ-.06,z);/* semelle */
 float dessus=smoothstep(.030,.020,abs(px))*smoothstep(FZ+.035,FZ+.05,z)*smoothstep(FZ+.155,FZ+.135,z)*step(s+.012,y);b=mix(b,c1*.72,dessus*.8);
 // Lacets et œillets sur la languette. Garder du contraste sur le blanc.
 float lacet=abs(fract((z-FZ)*57.+abs(px)*8.)-.5);
 float la=(1.-smoothstep(.14,.24,lacet))*dessus*step(abs(px),.021);
 b*=1.-.36*dessus;b=mix(b,mix(c3,vec3(.9),.5),la);
 b*=1.-.58*step(lacet,.16)*step(.018,abs(px))*dessus;
 float cote=step(.024,abs(px))*smoothstep(.0055,.0035,abs(fract(((z-FZ)+(y-.03)*.9)*17.)-.5)/17.)*step(FZ+.022,z)*step(z,FZ+.105)*step(s+.006,y)*step(y,.078);b=mix(b,c2*.79,cote);
 float talon=smoothstep(FZ-.018,FZ-.022,z)*step(s+.006,y);b=mix(b,c2,talon);
 float bout=smoothstep(FZ+.158,FZ+.162,z)*step(s,y);b=mix(b,c1*.86,bout);
 float se=smoothstep(s+w,s-w,y);b=mix(b,c3,se);b*=1.-.54*(1.-smoothstep(.0005,.0024+w,abs(y-s)));
 b*=1.-.32*(1.-smoothstep(.0004,.0015+w,abs(y-s+.006)));
 b*=1.-.22*se*(1.-smoothstep(.008,.015,y))*step(.68,fract(z*96.));b=mix(b,vec3(.03),smoothstep(.007+w,.007-w,y));b*=.94+.1*n3(vR*vec3(240.))*(1.-se);
 if(!gl_FrontFacing)b*=.3;diffuseColor.rgb=b;`)}; m.customProgramCacheKey=()=>(sport?'course':'soulier')+m.userData.k;return m};
// Une semelle légèrement évasée, avec les mêmes poids de peau que les souliers de base.
const formeCourse=B=>{
 if(B.course)return B.course;
 const geo=B.px.chaussures.geometry.clone(),pos=geo.attributes.position;
 const pied=B.J[bi.footL],orteil=B.J[bi.toeL],pente=(orteil.x-pied.x)/(orteil.z-pied.z);
 for(let i=0;i<pos.count;i++){
  const x=pos.getX(i),z=pos.getZ(i)-pied.z,y=pos.getY(i);
  const bord=1-sm(.025,.044,y),axe=Math.sign(x)*(pied.x+z*pente);
  pos.setX(i,x+(x-axe)*.115*bord);
  pos.setZ(i,pos.getZ(i)+(z-.065)*.032*bord);
 }
 geo.computeVertexNormals();
 return B.course=geo;
};
const souliers=(B,c1,c2,c3,sport)=>{const f=B.J[bi.footL],t=B.J[bi.toeL],q=new T.SkinnedMesh(sport?formeCourse(B):B.px.chaussures.geometry,matSoulier(c1,c2,c3,sport)),o=q.material.onBeforeCompile;q.material.userData.k=B.s;const n=x=>'('+x.toFixed(4)+')';q.material.onBeforeCompile=s=>{o(s);s.fragmentShader=s.fragmentShader.replace(/\bFX\b/g,n(f.x)).replace(/\bFZ\b/g,n(f.z)).replace(/\bPENTE\b/g,n((t.x-f.x)/(t.z-f.z)))};q.bind(B.m.skeleton,B.m.bindMatrix);q.frustumCulled=false;q.castShadow=q.receiveShadow=true;q.customDepthMaterial=F.depth;return q};
/* ---- Capuche, col, ceinture ---- */
const surface=(nu,nv,f,m,ferme=false)=>{const p=[],ix=[];for(let i=0;i<=nu;i++)for(let j=0;j<=nv;j++)p.push(...f(i/nu,j/nv));for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){const a=i*(nv+1)+j,b=a+nv+1;ix.push(a,b,a+1,b,b+1,a+1)}/* l'extérieur vers l'extérieur */{let cx=0,cy=0,cz=0,n=p.length/3,q=0;for(let i=0;i<n;i++){cx+=p[i*3]/n;cy+=p[i*3+1]/n;cz+=p[i*3+2]/n}if(ferme=='anneau'){cx=0;cy=0;cz=0}for(let i=0;i<ix.length;i+=3){const[a,b,c]=[ix[i]*3,ix[i+1]*3,ix[i+2]*3],ux=p[b]-p[a],uy=p[b+1]-p[a+1],uz=p[b+2]-p[a+2],vx=p[c]-p[a],vy=p[c+1]-p[a+1],vz=p[c+2]-p[a+2];q+=(p[a]-cx)*(uy*vz-uz*vy)+(p[a+1]-cy)*(uz*vx-ux*vz)+(p[a+2]-cz)*(ux*vy-uy*vx)}if(q<0)for(let i=0;i<ix.length;i+=3){const t=ix[i];ix[i]=ix[i+1];ix[i+1]=t}}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array(p),3));g.setAttribute('uv',new T.BufferAttribute(new Float32Array(p.length/3*2),2));g.setIndex(ix);g.computeVertexNormals();if(ferme){const n=g.attributes.normal;for(let i=0;i<=nu;i++){const a=i*(nv+1),b=a+nv;for(let k=0;k<3;k++){const x=(n.array[a*3+k]+n.array[b*3+k])/2;n.array[a*3+k]=n.array[b*3+k]=x}}}m.side=T.DoubleSide;return G(g,m)};
const etoffe=c=>{const m=mt(c,.94);m.onBeforeCompile=q=>{q.vertexShader='varying vec3 vR;\n'+q.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvR=position;');q.fragmentShader='varying vec3 vR;'+E.BRUIT+'\n'+q.fragmentShader.replace('#include <normal_fragment_maps>','{float por=n3(vR*34.)*.0016+n3(vR*90.)*.00058;'+E.BOSSE+'}').replace('#include <map_fragment>','#include <map_fragment>\ndiffuseColor.rgb*=(.94+.10*n3(vR*900.))*(gl_FrontFacing?1.:.6);')};m.customProgramCacheKey=()=>'etoffe1';return m};
const capuche=(B,c,ts)=>{const M=mesures(B),k=M.h?1:.88,m=etoffe(c),y0=M.sy+(M.h?.092:.082),zc=-.006;
 /* un bourrelet autour du cou, large et tombant dans le dos, mince devant */
 const o=surface(56,20,(u,w)=>{const a=(u-.5)*2*2.62,ar=Math.cos(a)*.5+.5,/* 1 au dos */e=Math.pow(ar,.8),R=(.080+.022*e)*k,cx=Math.sin(a)*R*1.02,cz=zc-Math.cos(a)*R*(a>-1.57&&a<1.57?1.0:1.12),cy=y0-.058*(1-e)*k-.016*e,t=w*2*Math.PI,ra=(.018+.036*e)*k,rb=(.024+.042*e)*k,pl=1+.10*bruit(a*2.2,w*5,1.7)*e,d=Math.cos(t)*ra*pl,h=Math.sin(t)*rb*pl;const nx=Math.sin(a),nz=-Math.cos(a);return[cx+nx*d,cy+h-Math.max(0,d)*.75*e,cz+nz*d]},m,true);
 const g=Gr(o);for(const s of[-1,1])g.add(G(new T.TubeGeometry(new T.CatmullRomCurve3([.058,.085,.125,.170,.215].map((d,i)=>{const x=s*(.034+.0025*i)*k,y=y0-d*k;return v(x,y,ts.devant(x,y)+.004)})),24,.0026,8),mt('#e9eef1',.8)));return g};
const colMontant=(B,c)=>{const M=mesures(B),k=M.h?1:.86,y0=M.sy+(M.h?.050:.043);return surface(56,10,(u,w)=>{const a=(u-.5)*2*2.86,b=Math.cos(a)*.5+.5,R=(.084-.012*w+.004*Math.sin(w*Math.PI))*k;return[Math.sin(a)*R*1.02,y0+.062*w*k-.030*(1-b)*k+.012*b,.004-Math.cos(a)*R*(Math.cos(a)>0?.90:1.18)+w*.004*(1-b)]},etoffe(c))};
/* où passe le tissu : profondeur devant ou derrière à (x, y), hauteur à (x, z) */
const surTissu=(k)=>{const{q,sd,M}=k,pr=(x,a,b,ia,ib,ic,s)=>{let m=-9;for(let r=.012;r<.05&&m==-9;r+=.010)for(let i=0;i<NT;i++){if(sd[i]<0)continue;const u=i*3;if(Math.abs(q[u+ia]-a)<r&&Math.abs(q[u+ib]-b)<r&&(s?M.Ns[u+ic]*s>.15:1)){const c=q[u+ic]*(s||1);if(c>m)m=c}}return m*(s||1)};return{devant:(x,y)=>pr(0,x,y,0,1,2,1),dos:(x,y)=>pr(0,x,y,0,1,2,-1),haut:(x,z)=>pr(0,x,z,0,2,1,1),cote:(y,z,s)=>pr(0,y,z,1,2,0,s)}};
/* ---- Accessoires de tête : tours mesurés sur la tête coiffée ---- */
const TETE=B=>{const h=B.J[bi.head],M=mesures(B);return{h,k:M.h?1:.965,y:h.y,z:h.z+(M.h?.004:.006)}};
const ellipse=(R,q=1.24)=>o=>{o.scale.set(R,1,R*q);return o};
// Passepoils et détails en relief, attachés aux mêmes os que l'accessoire.
const cordon=(points,r,m)=>G(new T.TubeGeometry(new T.CatmullRomCurve3(points),Math.max(12,points.length*2),r,6),m);
// La calotte, les coutures et le bord de la visière partagent la même courbure.
const casquette=(B,c)=>{
 const t=TETE(B),m=etoffe(c),fil=mt(c,.73),lisere=mt('#43d6cb',.62);
 fil.color.multiplyScalar(.34);m.color.multiplyScalar(.67);
 const calotte=(a,w)=>{
  const f=w*R90,r=Math.pow(Math.cos(f),.74),av=Math.max(0,Math.cos(a));
  const relief=r*(1-.012*Math.cos(6*a+Math.PI)*Math.sin(2*f));
  return [Math.sin(a)*.0915*relief,Math.pow(Math.sin(f),.86)*(.101+.006*av),Math.cos(a)*.108*relief];
 };
 const visiere=(u,w)=>{
  const a=(2*u-1)*1.13,x=Math.sin(a)*.092*(1+.12*w);
  return [x,.004-.013*w*w-1.9*x*x*w,.108*Math.cos(a)+w*(.074-.056*a*a)];
 };
 const g=Gr(surface(60,16,(u,w)=>calotte(2*Math.PI*u,w),m),surface(42,10,visiere,m));
 const tour=Lat([[.0905,.001],[.092,0],[.092,.009],[.0915,.011]],fil,null,null,56);
 tour.scale.z=1.18;g.add(tour);
 for(let i=0;i<6;i++){
  const a=(i+.5)*Math.PI/3;
  g.add(cordon(Array.from({length:16},(_,j)=>v(...calotte(a,.045+.935*j/15)).multiplyScalar(1.005)),.00105,fil));
 }
 g.add(Lat([[.009,.001],[.008,.004],[.0001,.005]],m,[0,.103,0],null,20));
 const arc=w=>Array.from({length:31},(_,i)=>v(...visiere(i/30,w)));
 g.add(cordon(arc(.90),.0008,fil),cordon(arc(1),.0018,lisere));
 g.position.set(0,t.y+.074*t.k,t.z-.002);g.rotation.x=-.12;g.scale.setScalar(t.k);
 return [[g,'head']];
};
// Arceau rembourré et coussinets ovales. L'axe local Y sort de chaque oreillette.
const casque=(B,c)=>{
 const t=TETE(B),metal=mt(c,.33,.46),coque=mt(c,.42,.18),mousse=mt('#19212a',.84),joint=mt('#131c23',.45);
 const arceau=(ouverture,rx,ry,e,largeur,m)=>surface(44,12,(u,w)=>{
  const a=(u-.5)*ouverture,b=w*2*Math.PI;
  const rond=x=>Math.sign(x)*Math.pow(Math.abs(x),.5);
  const r=e*rond(Math.cos(b));
  return [(rx+r)*Math.sin(a),(ry+r)*Math.cos(a),largeur*rond(Math.sin(b))];
 },m,true);
 const g=Gr(arceau(3.04,.103,.126,.0038,.013,metal),arceau(1.85,.098,.118,.0065,.014,mousse));
 for(const s of [-1,1]){
  const cote=Gr(
   Lat([[.0001,-.003],[.025,-.004],[.036,-.004],[.039,0],[.039,.005],[.037,.010],[.030,.016],[.0001,.016]],coque),
   Lat([[.030,.015],[.031,.016],[.031,.018],[.027,.019],[.0001,.019]],joint),
   Lat([[.027,.018],[.0265,.020],[.022,.021],[.0001,.021]],metal),
   Lat([[.0001,-.005],[.018,-.005],[.020,-.017],[.025,-.020],[.031,-.019],[.036,-.015],[.037,-.009],[.036,-.004],[.0001,-.004]],mousse)
  );
  cote.position.set(s*.092,-.002,0);cote.rotation.z=-s*R90;cote.scale.set(1.13,1,.965);
  g.add(cote,Bx(.011,.027,.021,joint,[s*.103,.028,0],null,.004),Bx(.012,.017,.015,metal,[s*.104,.032,0],null,.003));
 }
 g.position.set(0,t.y+.030*t.k,t.z-.026);g.scale.setScalar(t.k);
 return [[g,'head']];
};
/* Le cadran ne change pas pendant le mouvement. Une seule texture pour les deux anneaux,
   les index et les aiguilles, partagée entre les portraits et la carte. */
let faceMontre;
const cadran=()=>{
 if(faceMontre)return faceMontre;
 const toile=document.createElement('canvas');toile.width=toile.height=256;
 const ctx=toile.getContext('2d');ctx.translate(128,128);ctx.rotate(-Math.PI/12);
 const verre=ctx.createLinearGradient(-48,-104,48,104);
 verre.addColorStop(0,'#263f50');verre.addColorStop(.55,'#08151b');verre.addColorStop(1,'#02070f');
 ctx.fillStyle=verre;ctx.fillRect(-128,-128,256,256);
 ctx.lineCap='round';
 for(let i=0;i<60;i++){
  const grand=i%5===0;
  ctx.beginPath();ctx.moveTo(0,-117);ctx.lineTo(0,grand?-103:-113);ctx.strokeStyle=grand?'#fff':'#94a7b3';ctx.lineWidth=grand?5:2;ctx.stroke();ctx.rotate(Math.PI/30);
 }
 for(const [r,a,c] of [[86,4.9,'#30e1d1'],[64,3.6,'#ffd321']]){
  const arc=(angle,c)=>{ctx.beginPath();ctx.arc(0,0,r,-1.52,angle-1.52);ctx.lineWidth=13;ctx.strokeStyle=c;ctx.stroke()};
  arc(Math.PI*2,'#29404d');arc(a,c);
 }
 ctx.strokeStyle='#fff';ctx.lineWidth=10;ctx.beginPath();ctx.moveTo(-39,-24);ctx.lineTo(0,0);ctx.lineTo(54,-43);ctx.stroke();
 ctx.beginPath();ctx.arc(0,0,7,0,Math.PI*2);ctx.fillStyle='#eefbff';ctx.fill();
 return faceMontre=new T.MeshBasicMaterial({map:new T.CanvasTexture(toile)});
};
const modeleMontre=B=>{
 const main=B.J[bi.handL],axe=main.clone().sub(B.J[bi.farmL]).normalize(),r=mesures(B).h?.0305:.0265;
 const dos=v(.55,.8,-.1);dos.addScaledVector(axe,-dos.dot(axe)).normalize();
 const acier=mt('#8898a2',.31,.64),noir=mt('#19232b',.38,.22),silicone=mt('#171c22',.78);
 const bracelet=Lat([[r-.002,-.012],[r+.001,-.012],[r+.0025,-.010],[r+.0025,-.0085],[r+.002,-.008],[r+.0026,-.007],[r+.0026,.007],[r+.002,.008],[r+.0025,.0085],[r+.0025,.010],[r+.001,.012],[r-.002,.012],[r-.002,-.012]],silicone,null,[R90,0,0],32);
 const bande=Gr(bracelet);bande.scale.y=.86;
 const lunette=Lat([[.020,0],[.022,.002],[.022,.008],[.021,.009],[.020,.0095],[.019,.0095],[.0185,.008]],acier);
 const boitier=Gr(lunette,Cy(.021,.007,noir,[0,.002,0]),
  G(new T.CircleGeometry(.0195,48),cadran(),[0,.0080,0],[-R90,0,0],false),
  Cy(.0035,.003,acier,[.022,.004,0],[0,0,R90],16),Cy(.0028,.001,mt('#ffaf32',.48),[.024,.004,0],[0,0,R90],16));
 for(const s of [-1,1])boitier.add(Bx(.025,.006,.010,noir,[0,-.003,s*.018],[s*.46,0,0],.001));
 boitier.position.y=r*.86+.001;
 const g=Gr(bande,boitier);
 g.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(v().crossVectors(dos,axe),dos,axe));
 g.position.copy(main).addScaledVector(axe,-.034);
 return {g,silicone};
};
const montre=(B,c)=>{
 // L'attache déplace le groupe. Une copie partage les maillages du corps sans changer leur repère.
 const {g,silicone}=B.montre??=modeleMontre(B);
 silicone.color.copy(lin(c));
 return [[g.clone(),'farmL']];
};
const ACC={
 gants:()=>[],
 laurier:(B)=>{const t=TETE(B),k=t.k,m=mt('#e2ab2a',.32,.75),g=Gr();for(const s of[-1,1]){const n=13;for(let i=0;i<n;i++){const u=i/(n-1),a=Math.PI-u*2.62,x=Math.sin(a)*.0985,z=Math.cos(a)*.1150;for(const q of[-1,1]){const f=G(new T.SphereGeometry(1,10,8),m,[s*x*(1+.03*q),.006*q+.010*Math.sin(u*3),z*(1+.03*q)]);f.scale.set(.0052,.0095,.0215*(1-.25*u));f.rotation.set(q*.38,s*(a+Math.PI/2)+(s>0?0:Math.PI)*0+q*.30,0);g.add(f)}}g.add(G(new T.TubeGeometry(new T.CatmullRomCurve3(Array.from({length:16},(_,i)=>{const a=Math.PI-i/15*2.55;return v(s*Math.sin(a)*.0965,.004,Math.cos(a)*.1130)})),30,.0022,6),m))}g.position.set(0,t.y+.078*k,t.z-.004);g.rotation.x=-.16;g.scale.setScalar(k*.985);return[[g,'head']]},
 bandeau:(B,c)=>{const t=TETE(B),o=Lat([[.0905,-.017],[.0945,-.015],[.0955,0],[.0945,.015],[.0905,.017]],etoffe(c),[0,t.y+.073*t.k,t.z-.004],[-.16,0,0],64);o.scale.set(.954*t.k,1,1.18*t.k);return[[o,'head']]},
 casquette,
 bonnet:(B,c,c2)=>{const t=TETE(B),k=t.k,m=etoffe(c),r=surface(64,16,(u,w)=>{const a=u*2*Math.PI,f=w*Math.PI/2,q=Math.pow(Math.cos(f),.62),n=1+.012*Math.cos(a*32);return[Math.sin(a)*.0945*q*n,.026+Math.pow(Math.sin(f),.9)*.086,Math.cos(a)*.1115*q*n]},m,false),b=surface(96,8,(u,w)=>{const a=u*2*Math.PI,q=1+.012*Math.cos(a*36)+.035*Math.sin(w*Math.PI)+.02;return[Math.sin(a)*.0945*q,.040*w-.004,Math.cos(a)*.1115*q]},etoffe(c2)),p=G(new T.IcosahedronGeometry(.027,3),etoffe(c2),[0,.130,-.004]);{const a=p.geometry.attributes.position;for(let i=0;i<a.count;i++){const x=v(a.getX(i),a.getY(i),a.getZ(i)),q=1+.16*bruit(x.x*260,x.y*260,x.z*260);a.setXYZ(i,x.x*q,x.y*q,x.z*q)}p.geometry.computeVertexNormals()}const g=Gr(r,b,p);
 const bord=etoffe(c2);
 for(const y of [0,.033]){
  const o=G(new T.TorusGeometry(.098,.0027,6,60),bord,[0,y,0],[R90,0,0]);o.scale.y=1.18;g.add(o);
 }
 g.add(Bx(.041,.022,.005,mt('#1b2933'),[0,.017,.118],null,.002),
       cordon([v(-.01,.012,.121),v(0,.023,.121),v(.01,.012,.121)],.0018,mt('#f4f6f7')));
 g.position.set(0,t.y+.046*k,t.z-.006);g.rotation.x=-.15;g.scale.setScalar(k);return[[g,'head']]},
 lunettes:(B)=>{const t=TETE(B),k=t.k,ver=new T.MeshStandardMaterial({color:lin('#223e50'),roughness:.21,metalness:.22,envMapIntensity:1.25,emissive:lin('#102030'),side:T.DoubleSide}),mo=mt('#17212b',.32),g=Gr();
 ver.onBeforeCompile=q=>{q.fragmentShader=q.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
  vec3 reflet=reflect(-normalize(vViewPosition),normal);
  float bande=smoothstep(-.18,.32,reflet.y-.22*reflet.x);
  totalEmissiveRadiance+=vec3(.042,.092,.132)*bande+vec3(.08,.11,.14)*pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);`)};
 for(const s of[-1,1]){g.add(surface(20,12,(u,w)=>{const a=u*Math.PI*2,r=.5+.5*w,x=Math.sign(Math.cos(a))*Math.pow(Math.abs(Math.cos(a)),.72)*.026*w,y=Math.sign(Math.sin(a))*Math.pow(Math.abs(Math.sin(a)),.72)*.0185*w-(.003*Math.cos(a)*s*w);const X=s*.0315+x;return[X,y,.004-X*X*5.2]},ver),G(new T.TubeGeometry(new T.CatmullRomCurve3(Array.from({length:22},(_,i)=>{const a=i/22*Math.PI*2,x=Math.sign(Math.cos(a))*Math.pow(Math.abs(Math.cos(a)),.72)*.0268,y=Math.sign(Math.sin(a))*Math.pow(Math.abs(Math.sin(a)),.72)*.0192-(.003*Math.cos(a)*s),X=s*.0315+x;return v(X,y,.0045-X*X*5.2)}),true),66,.0021,8,true),mo),G(new T.TubeGeometry(new T.CatmullRomCurve3([[s*.058,.006,-.013],[s*.074,.006,-.045],[s*.077,.002,-.085],[s*.075,-.014,-.108]].map(p=>v(...p))),20,.0024,8),mo))}g.add(G(new T.TubeGeometry(new T.CatmullRomCurve3([v(-.0065,.006,.004),v(0,.0085,.006),v(.0065,.006,.004)]),10,.0022,8),mo));const OE=OEIL(B);g.position.set(0,OE.y+.001,OE.z+.0135);g.scale.setScalar(k);return[[g,'head']]},
 casque,
 montre,
 ceinture:(B,c)=>{const M=mesures(B),m=mt(c,.5),y=M.taille+(M.h?.036:.040),pts=[],zc=M.h?.022:.030;/* tour de taille mesuré */const n=72,R=new Float32Array(n);for(let i=0;i<NT;i++){if(M.bras[i]>.2)continue;const p=i*3;if(Math.abs(M.P[p+1]-y)>.055)continue;const x=M.P[p],z=M.P[p+2]-zc,a=Math.round((Math.atan2(x,z)/(2*Math.PI)+1)*n)%n,r=Math.hypot(x,z);for(let d=-3;d<=3;d++){const q=(a+d+n)%n;R[q]=Math.max(R[q],r*Math.cos(d/n*2*Math.PI))}}const r=a=>{const q=(a%1+1)%1*n,i=Math.floor(q);return li(R[i%n],R[(i+1)%n],q-i)+.016};
  const o=surface(96,8,(u,w)=>{const a=u*2*Math.PI,av=Math.cos(a)*.5+.5,h=(.052-.016*av),e=.004*Math.sin(w*Math.PI);return[Math.sin(a)*(r(u)+e),y+(w-.5)*2*h,Math.cos(a)*(r(u)+e)+zc]},m,false),z=r(0)+zc;return[[Gr(o,Bx(.050,.052,.006,mt('#cdd6dc',.25,.9),[0,y,z+.006],null,.002),Bx(.030,.034,.008,m,[0,y,z+.007],null,.002)),'spine']]},
 sac:(B,c,c2,ts)=>{const M=mesures(B),k=M.h?1:.90,m=etoffe(c),n=etoffe(c2),g=Gr(),x=.0;const co=surface(40,24,(u,w)=>{const a=u*2*Math.PI,b=(w-.5)*Math.PI,q=Math.pow(Math.cos(b),.28),S=t=>Math.sign(t)*Math.pow(Math.abs(t),.55);return[S(Math.cos(a))*.140*q,Math.sign(b)*Math.pow(Math.abs(Math.sin(b)),.8)*.215,S(Math.sin(a))*.078*q*(1-.18*w)]},m,true);const po=surface(32,16,(u,w)=>{const a=u*2*Math.PI,b=(w-.5)*Math.PI,q=Math.pow(Math.cos(b),.3),S=t=>Math.sign(t)*Math.pow(Math.abs(t),.6);return[S(Math.cos(a))*.105*q,Math.sin(b)*.080-.075,S(Math.sin(a))*.038*q-.080]},n,true);g.add(co,po,G(new T.TubeGeometry(new T.CatmullRomCurve3([[-.030,.205,.01],[-.024,.248,.012],[.024,.248,.012],[.030,.205,.01]].map(p=>v(...p))),20,.006,8),n),Bx(.17,.006,.010,mt('#cdd6dc',.3,.8),[0,.020,-.076],null,.002));// Fermeture de la poche, tirette et bandes réfléchissantes.
 const zip=mt('#243b49',.52),metal=mt('#d6e6ea',.38,.28);
 g.add(Bx(.17,.006,.009,zip,[0,-.044,-.115],null,.002),
       Bx(.012,.014,.008,metal,[.071,-.044,-.12],null,.003),
       Bx(.009,.034,.006,zip,[.068,-.060,-.123],[0,0,-.19],.002));
 for(const s of [-1,1])g.add(cordon([v(s*.103,.039,-.055),v(s*.093,.14,-.053),v(s*.074,.177,-.05)],.0038,metal));
 g.add(cordon([v(-.029,.089,-.070),v(0,.129,-.067),v(.029,.089,-.070)],.004,n));
 g.position.set(0,M.sy-.175*k,(M.h?-.185:-.150));g.scale.setScalar(k);
  /* bretelles : de l'épaule, sur la poitrine, sous le bras, posées sur le tissu */const br=Gr();for(const s of[-1,1]){const X=s*(M.h?.092:.078),l=[],y0=M.sy;l.push([X*.9,y0+.030,ts.dos(X*.9,y0+.030)-.006]);for(const z of[-.045,-.015,.015,.040])l.push([X,ts.haut(X,z)+.004,z]);for(const[d,q]of[[.010,1.04],[-.035,1.12],[-.080,1.24],[-.120,1.40]])l.push([X*q,y0+d,ts.devant(X*q,y0+d)+.004]);for(const[d,z]of[[-.150,.045],[-.170,.0],[-.185,-.045]])l.push([ts.cote(y0+d,z,s)+s*.004,y0+d,z]);l.push([X*1.2,y0-.215,ts.dos(X*1.2,y0-.215)-.004]);
   const cu=new T.CatmullRomCurve3(l.map(p=>v(...p)));br.add(surface(72,4,(u,w)=>{const p=cu.getPoint(u),t=cu.getTangent(u),n=v(p.x*(p.y<y0-.11?1.6:.35),p.y>y0-.02?(p.y-y0+.02)*1.6:0,p.z).normalize(),la=v().crossVectors(t,n).normalize();return p.addScaledVector(la,(w-.5)*.040).addScaledVector(n,.002).toArray()},n))}return[[g,'chest'],[br,'chest']]},
};
let OE={};const OEIL=B=>OE[B.s]??=(()=>{const g=B.px.yeux.geometry;g.computeBoundingBox();const b=g.boundingBox;return{y:(b.min.y+b.max.y)/2,z:b.max.z}})();
/* bord du couvre-chef : (normale, distance) ; au-dessus, les cheveux sont cachés */
const BORD={casquette:B=>[.12,.081],bonnet:B=>[.15,.052],velo:B=>[.05,.058]};
/* ---- Matériel posé à côté de soi ---- */
// On ne construit chaque objet fixe qu'à son premier portrait.
// Les copies se placent indépendamment et partagent la géométrie et les matériaux.
const objetFixe=creer=>{
 let modele;
 return ()=>(modele??=creer()).clone();
};
const gourde=()=>{
 const inox=mt('#c3cbd1',.28,.72),alu=mt('#158c8a',.33,.61),bouchon=mt('#19232b',.55);
 const corps=Lat([[0,.009],[.035,.009],[.035,.012],[.0375,.014],[.0375,.178],[.037,.187],[.034,.193],[.028,.199],[.023,.202],[.022,.210],[0,.210]],alu);
 const g=Gr(corps,
  Lat([[.033,0],[.036,.001],[.038,.004],[.038,.012],[.0378,.014],[.036,.015]],inox),
  Lat([[.022,.202],[.0225,.205],[.0225,.211],[.021,.212]],inox),
  Lat([[.018,.21],[.024,.21],[.026,.214],[.026,.217],[.025,.218],[.026,.221],[.026,.236],[.024,.24],[0,.24]],bouchon),
  Lat([[.026,.217],[.026,.219],[.025,.22]],alu));
 const anse=cordon([v(.011,.234,0),v(.025,.252,0),v(.047,.249,0),v(.047,.222,0),v(.025,.222,0)],.004,bouchon);
 g.add(anse,Cy(.0045,.052, inox,[.017,.228,0],[R90,0,0],18));
 return g;
};
const serviette=()=>{
 // Une coupe arrondie, légèrement bombée à la pliure, pliée trois fois.
 const m=etoffe('#ebeff0'),tissu=m.onBeforeCompile;
 m.onBeforeCompile=q=>{
  tissu(q);
  q.fragmentShader=q.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
   float x=abs(vR.x-.094),p=fwidth(x)+.00001;
   float lisere=abs(x-.014);
   float tisse=1.-smoothstep(.007-p,.007+p,x);
   tisse+=1.-smoothstep(.001-p,.001+p,lisere);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.016,.43,.41),clamp(tisse,0.,1.));
   diffuseColor.rgb*=.71+.47*n3(vR*680.);
  `);
 };
 m.customProgramCacheKey=()=>'eponge';
 const rond=x=>Math.sign(x)*Math.pow(Math.abs(x),.52);
 const linge=surface(40,28,(u,w)=>{
  const a=2*Math.PI*w,b=(u-.5)*Math.PI,x=.146*rond(Math.sin(b)),r=Math.pow(Math.max(0,Math.cos(b)),.19);
  const z=.098*r*rond(Math.cos(a));
  const pli=.0015*Math.sin(x*46+z*23)+.00065*Math.sin(x*98-z*68);
  return [x,.017*r*rond(Math.sin(a))+pli,z];
 },m,true);
 const g=Gr();
 for(let i=0;i<3;i++){
  const q=linge.clone();q.position.set(i===1?-.004:0,.018+.034*i,0);q.rotation.y=.032*(i-1);
  g.add(q);
 }
 return g;
};
// Les rainures et le grain du ballon suivent la sphère sans anneaux supplémentaires.
const ballon=or=>{
 const m=or?mt('#dfa41c',.3,.72):mt('#bf4b16',.77);
 m.customProgramCacheKey=()=>'cuir';
 m.onBeforeCompile=q=>{
  q.vertexShader='varying vec3 vR;\n'+q.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvR=position;');
  q.fragmentShader='varying vec3 vR;'+E.BRUIT+'\n'+q.fragmentShader
   .replace('#include <map_fragment>',`#include <map_fragment>
    vec3 p=normalize(vR);
    float canal=min(min(abs(p.y),abs(p.x)),abs(abs(p.z)-(.47+.27*p.x*p.x)));
    float bord=min(.028,fwidth(canal)*.6)+.003;
    float joint=1.-smoothstep(.021-bord,.021+bord,canal);
    float grain=n3(vR*420.);
    diffuseColor.rgb=mix(diffuseColor.rgb*(.74+.45*grain),vec3(.006,.004,.003),joint);
   `)
   .replace('#include <normal_fragment_maps>','{float por=.00065*grain-.0013*(1.-smoothstep(.01,.041,canal));'+E.BOSSE+'}');
 };
 return Gr(G(new T.SphereGeometry(.122,48,32),m,[0,.122,0],[.53,.61,.28]));
};
const OBJ={
 gourde:objetFixe(gourde),
 serviette:objetFixe(serviette),
 ballon:objetFixe(()=>ballon(false)),
 ballonor:objetFixe(()=>ballon(true)),
 sacsport:()=>{const m=etoffe('#17406e'),n=etoffe('#f4c21b'),g=Gr(surface(40,28,(u,w)=>{const a=u*2*Math.PI,x=(w-.5)*2,q=Math.pow(Math.max(0,1-Math.pow(Math.abs(x),7)),.32),S=t=>Math.sign(t)*Math.pow(Math.abs(t),.75);return[x*.27,Math.max(.002,.135+S(Math.sin(a))*.135*q*(1+.03*bruit(x*4,a,2))),S(Math.cos(a))*.135*q]},m,true));for(const s of[-1,1])g.add(surface(32,3,(u,w)=>{const a=u*Math.PI*2;return[s*.135+(w-.5)*.030,Math.max(.003,.135+Math.sin(a)*.1395),Math.cos(a)*.1395]},n),G(new T.TubeGeometry(new T.CatmullRomCurve3([[-.12,.262,s*.045],[-.09,.345,s*.030],[.09,.345,s*.030],[.12,.262,s*.045]].map(p=>v(...p))),28,.008,8),n));g.add(Bx(.42,.008,.012,mt('#cdd6dc',.3,.8),[0,.2715,0],null,.002));return g},
 canne:()=>{const g=Gr(Cy(.0135,.96,mt('#f4c21b',.4),[0,.50,0]),Cy(.0165,.26,mt('#14191e',.85),[0,.87,0])),p=mt('#cf3530',.5);const s=new T.Shape();s.moveTo(0,0);s.quadraticCurveTo(.13,-.012,.245,.040);s.lineTo(.245,.088);s.quadraticCurveTo(.13,.062,.012,.080);s.closePath();const l=G(new T.ExtrudeGeometry(s,{depth:.018,bevelEnabled:true,bevelSize:.005,bevelThickness:.005,bevelSegments:2}),p,[-.012,.005,-.009]);g.add(l,G(new T.SphereGeometry(.036,24,16),mt('#f4f6f7',.5),[.30,.036,.06]));for(let i=0;i<10;i++){const a=i*2.4,y=1-2*(i+.5)/10,r=Math.sqrt(1-y*y);g.add(G(new T.SphereGeometry(.0062,8,6),mt('#28323a',.9),[.30+Math.cos(a)*r*.033,.036+y*.033,.06+Math.sin(a)*r*.033]))}return g},
 raquettes:()=>{const g=Gr(),c=mt('#cf3530',.45),n=mt('#1b232a',.7);for(const s of[-1,1]){const q=Gr(),t=new T.CatmullRomCurve3(Array.from({length:28},(_,i)=>{const a=i/28*2*Math.PI;return v(Math.sin(a)*(.098+.022*Math.cos(a)),Math.cos(a)*.27,Math.max(0,Math.cos(a)-.6)*.06)}),true);q.add(G(new T.TubeGeometry(t,110,.0085,10,true),c),Bx(.165,.30,.006,n,[0,.0,0],null,.003),Bx(.10,.10,.016,mt('#f4c21b',.6),[0,.01,.010],null,.004),Bx(.12,.018,.022,mt('#22b8b0',.6),[0,.045,.018],null,.004));for(let i=-3;i<=3;i++)q.add(Bx(.150,.006,.010,c,[0,i*.040-.004,.004],null,.002));q.position.set(s*.115,.272,s*.018);q.rotation.set(-.17,s*.14,s*-.05);g.add(q)}return g},
 disques:()=>{const g=Gr(),d=(R,e,c)=>{const m=mt(c,.55);return Gr(Lat([[.026,-e/2],[R*.30,-e/2],[R*.33,-e*.26],[R*.78,-e*.26],[R*.83,-e/2],[R*.97,-e/2],[R,-e*.35],[R,e*.35],[R*.97,e/2],[R*.83,e/2],[R*.78,e*.26],[R*.33,e*.26],[R*.30,e/2],[.026,e/2]],m,null,null,64),Lat([[.0255,-e/2-.001],[.052,-e/2-.001],[.052,e/2+.001],[.0255,e/2+.001]],mt('#cdd6dc',.25,.9),null,null,40))};let y=0;for(const[R,e,c]of[[.225,.062,'#cf3530'],[.225,.054,'#2563c9'],[.225,.046,'#f4c21b'],[.225,.038,'#2f9e57']]){const o=d(R,e,c);o.position.set((bruit(y*40,1,1))*.012,y+e/2,(bruit(1,y*40,1))*.012);y+=e;g.add(o)}return g},
 velo:(or)=>{const s=1.02,cad=or?mt('#e2ab2a',.26,.8):mt('#22b8b0',.3),n=mt('#14191e',.7),al=mt('#cdd6dc',.25,.9),R=.335,ar=-.40,av=.60,g=Gr(),t=(a,b,r,m=cad)=>{const A=v(...a),Bq=v(...b),d=Bq.clone().sub(A),o=Cy(r,d.length(),m,A.clone().addScaledVector(d,.5).toArray(),null,18);o.quaternion.setFromUnitVectors(v(0,1,0),d.normalize());g.add(o)};for(const z of[ar,av]){g.add(G(new T.TorusGeometry(R,.0135,12,80),n,[0,R+.014,z],[0,R90,0]),G(new T.TorusGeometry(R-.020,.0095,10,80),al,[0,R+.014,z],[0,R90,0]),Cy(.016,.08,al,[0,R+.014,z],[0,0,R90]));for(let i=0;i<12;i++)g.add(Cy(.0012,2*R-.03,al,[0,R+.014,z],[i*Math.PI/12+.1,0,0],6))}
  const bb=[0,.285,.0],sel=[0,.80*s,-.155],hd=[0,.79*s,.415],fo=[0,.655*s,.455];t(bb,[0,.735*s,-.130],.0165);t(bb,fo,.0215);t([0,.725*s,-.130],hd,.0165);t(hd,fo,.0195);for(const x of[-.042,.042]){t([x*.35,bb[1],bb[2]],[x,R+.014,ar],.0085);t([x*.25,.715*s,-.13],[x,R+.014,ar],.0070);t([x*.6,fo[1]-.02,fo[2]+.012],[x,R+.014,av],.0100)}t([0,.735*s,-.13],sel,.0125,n);const se=surface(24,10,(u,w)=>{const a=u*2*Math.PI,z=w-.5;return[Math.cos(a)*(.016+.052*Math.pow(1-w,1.6))*Math.pow(Math.max(0,1-Math.pow(Math.abs(z*2),8)),.4),.818*s+Math.sin(a)*.016,-.255+w*.265]},n,true);g.add(se);t(hd,[0,.835*s,.400],.014,n);t([0,.835*s,.400],[0,.842*s,.480],.013,n);g.add(Cy(.0125,.40,n,[0,.842*s,.480],[0,0,R90]));for(const x of[-1,1]){const c=new T.CatmullRomCurve3([[x*.195,.842*s,.480],[x*.205,.842*s,.545],[x*.205,.800*s,.585],[x*.205,.735*s,.560],[x*.205,.722*s,.500]].map(p=>v(...p)));g.add(G(new T.TubeGeometry(c,30,.0135,10),n))}g.add(Cy(.088,.004,al,[.052,bb[1],0],[0,0,R90],56),Cy(.066,.006,n,[.052,bb[1],0],[0,0,R90],56),Cy(.030,.02,al,[.045,R+.014,ar],[0,0,R90]));t([.072,.285,0],[.080,.130,.062],.0085,n);t([-.072,.285,0],[-.080,.440,-.062],.0085,n);g.add(Bx(.07,.016,.05,n,[.115,.128,.062]),Bx(.07,.016,.05,n,[-.115,.442,-.062]));return g},
};
OBJ.veloor=()=>OBJ.velo(1);
/* ---- Habiller ---- */
const HAUTS={debardeur:1,tshirt:1,logo:1,manches:1,basket:1,foot:1,velo:1,veste:1,sweat:1},BASS={short:1,legging:1,jogging:1,shortbasket:1};
let LOGO=null;const logo=()=>LOGO??=new Promise(ok=>{const i=new Image();i.onload=()=>ok(i);i.onerror=()=>ok(null);i.src=(window.FIT3D_BASE||'')+'enseigne.webp'});
const coul=(c,d)=>TISSUS[c]||d||TISSUS.noir;
/** look : { perso, peau, cheveux, teinte, haut, chaut, bas, cbas, pieds, cpieds, acc:[[id, couleur]], casque: vrai si le casque de vélo est sur la tête } */
F.habiller=async(B,l)=>{const cle=JSON.stringify([l.peau,l.cheveux,l.teinte,l.haut,l.chaut,l.bas,l.cbas,l.pieds,l.cpieds,l.acc,l.casque]);const poser=()=>{uni.uNu.value=1;uni.uT.value=1;uni.cP.value.copy(lin(PEAU[l.peau]??PEAU[3]))};
 if(B.mise?.cle===cle){poser();return B.mise}
 const M=mesures(B),M0=B.mise,g=new T.Group(),suivre=[],bas=BASS[l.bas]?l.bas:'short',haut=HAUTS[l.haut]?l.haut:'debardeur',forme=haut=='logo'?'tshirt':haut,fb=bas=='shortbasket'?'basket':bas;
 const acc=new Map(l.acc||[]);if(l.casque)for(const a of['bandeau','casquette','bonnet','casque','laurier'])acc.delete(a);const chev=await coiffure(B,l.cheveux),im=haut=='logo'?await logo():null,c1=coul(l.chaut),c2=coul(AVEC[l.chaut]||'blanc'),b1=coul(l.cbas),b2=coul(AVEC[l.cbas]||'turquoise');
 if(M0){B.g.remove(M0.g);M0.g.traverse(o=>{if(o.isMesh&&o.userData.sd){o.geometry.dispose();o.material.userData.u.mo.value?.dispose();o.material.dispose()}})}
 const sds=[],ajoute=(k,gg,m,piece)=>{const h=E.maille(B,k,gg,m);h.userData.piece=piece;g.add(h);sds.push(k.sd);return h};
 const gb=E.BAS[fb](M);ajoute(E.coque(B,gb),gb,E.tissu(b1,b2,{metal:l.cbas=='or'?.45:0,rayure:gb.rayure,rug:l.cbas=='or'?.48:fb=='legging'?.72:.92,froisse:fb=='legging'?.3:1,env:fb=='legging'?.8:.55}),'bas');
 const sport=haut==='tshirt',gh=E.HAUT[forme](M,y=>(E.DESSOUS[fb]||0)*sm(M.taille+.03,M.taille-.01,y),sport),serre=forme=='velo'||forme=='debardeur'||forme=='manches';
 const kh=E.coque(B,gh),hautTissu=E.tissu(c1,c2,{metal:l.chaut=='or'?.45:0,rayure:gh.rayure,motif:E.MOTIF[haut]?.(c1,c2,im),cadre:[-.30,.30,M.hy-.06,M.sy+.10],froisse:serre?.35:1,rug:l.chaut=='or'?.48:serre?.80:.93,cote:forme=='sweat'?.034:forme=='veste'?.028:sport?.014:0});
 if(sport){
  // Une nuance plus dense aux manches, sans texture supplémentaire.
  const {c1,c2,c3}=hautTissu.userData.u;
  c1.value.multiplyScalar(.57);
  if(l.chaut==='turquoise')c1.value.lerp(lin('#a2d9dc'),.15);
  c2.value.copy(c1.value).multiplyScalar(.30);
  c3.value.copy(c1.value).lerp(lin('#d8f5f1'),.26);
 }
 if(haut==='veste'){
  const {c1,c2,c3}=hautTissu.userData.u;
  c1.value.multiplyScalar(.73);
  c2.value.copy(c1.value).multiplyScalar(.40);
  c3.value.copy(c1.value).lerp(lin('#3ed8ca'),.58);
 }
 ajoute(kh,gh,hautTissu,'haut');
 /* chaussettes, puis chaussures */const mont=l.pieds=='montantes',ag=l.pieds=='argentees'||l.cpieds=='or',s1=l.pieds=='argentees'?'#cbd3da':mont?coul(l.cpieds,TISSUS.rouge):l.pieds=='couleur'?coul(l.cpieds,TISSUS.turquoise):l.pieds=='blanches'?'#eef2f4':'#171c22',s2=l.pieds=='argentees'?'#8d99a3':l.pieds=='blanches'?'#b9c4cb':l.pieds=='couleur'||mont?(E.CLAIR(s1)?'#171c22':'#eef2f4'):'#3a454e',s3=l.pieds=='noires'||!l.pieds?'#e6ebee':l.pieds=='blanches'?'#dfe5e9':'#f4f6f7',so=l.pieds=='noires'||!l.pieds?'#171c22':'#eef2f4';
 const ch=M.ay+(mont?.155:.095),gs={sdf:(i,x,y)=>M.jambe[i]>.5?Math.min(ch-y,y-M.ay+.03):-1,ecart:(i,x,y)=>.0018*sm(M.ay-.024,M.ay+.008,y),mini:(i,x,y)=>.0016*sm(M.ay-.024,M.ay+.008,y),lisse:2};if(fb!='legging')ajoute(E.coque(B,gs),gs,E.tissu(so,so,{cote:.09,froisse:.2}),'pieds');
 const sl=souliers(B,s1,s2,s3,l.pieds==='couleur');if(ag){sl.material.metalness=.62;sl.material.roughness=.32;sl.material.envMapIntensity=1.1}sl.userData.piece='pieds';g.add(sl);
 if(mont){const f=B.J[bi.footL],gm={sdf:(i,x,y,z)=>M.jambe[i]>.5?Math.min(M.ay+.090+(f.z-z)*.25-y,y-M.ay+.022):-1,ecart:(i,x,y,z)=>.0085+.003*sm(M.ay+.05,M.ay+.09,y),mini:()=>.006,lisse:12,zone:(i,x,y,z,s)=>Math.max(.014-s,-1)};ajoute(E.coque(B,gm),gm,E.tissu(s1,s2,{rug:.6,froisse:.25}),'pieds')}
 if(acc.has('gants')){const gg={sdf:(i,x,y,z)=>M.main[i]<.35&&M.tb[i]<1.7?-1:Math.min((M.tb[i]-1.93)*M.Lb,.018-M.doigt[i]),ecart:()=>.0026,mini:()=>.0022,lisse:2,zone:(i,x,y,z,s)=>.012-(M.tb[i]-1.93)*M.Lb};ajoute(E.coque(B,gg),gg,E.tissu('#1a2026',coul(acc.get('gants'),TISSUS.turquoise),{rug:.8,froisse:.3}),'gants')}
 const ts=surTissu(kh);const mets=(o,os,piece)=>{const[q,f]=attache(B,o,os);q.userData.piece=piece;g.add(q);suivre.push(f)};
 if(forme=='sweat')mets(capuche(B,c1,ts),'chest','haut');if(forme=='veste')mets(colMontant(B,c1),'chest','haut');
 for(const[a,c]of acc)if(ACC[a])for(const[o,os]of ACC[a](B,coul(c,TISSUS.turquoise),coul(AVEC[c]||'blanc'),ts))mets(o,os,a);
 /* cheveux */const te=lin(CHEVEUX[l.teinte]||CHEVEUX.chatain);chev.material.color.copy(te).multiplyScalar(2.4);B.px.sourcils.material.color.copy(te).multiplyScalar(.75);const bord=l.casque?'velo':[...acc.keys()].find(a=>BORD[a]);const u=chev.material.userData.u.uCh.value;if(bord){const[p,h]=BORD[bord](B),n=v(0,1,-Math.tan(p)).normalize(),t=TETE(B);u.set(n.x,n.y,n.z,n.dot(v(0,t.y+h*t.k,t.z)))}else u.set(0,0,0,9);
 g.add(chev);B.px.cheveux.visible=B.px.chaussures.visible=false;
 const aH=B.m.geometry.attributes.aH,A=aH.array;for(let i=0;i<A.length;i++){const m=mp[i];A[i]=0;for(const s of sds)if(s[m]>.040){A[i]=1;break}}aH.needsUpdate=true;
 B.g.add(g);poser();return B.mise={cle,g,suivre:()=>suivre.forEach(f=>f())}};
/** Rend au corps sa tenue d'exercice, muscles visibles, avec le teint, les cheveux et les couleurs de la personne. */
F.deshabiller=(B,l)=>{if(B.mise){B.g.remove(B.mise.g);B.mise=null;B.px.chaussures.visible=true;B.m.geometry.attributes.aH.array.fill(0);B.m.geometry.attributes.aH.needsUpdate=true}uni.uNu.value=0;if(l){uni.uT.value=1;uni.cP.value.copy(lin(PEAU[l.peau]??PEAU[3]))}};
F.vestiaire={PEAU,CHEVEUX,TISSUS,AVEC,COIFFURES,OBJ,ACC,coiffure,matCheveux,surface,etoffe,mt,TETE};
})();
