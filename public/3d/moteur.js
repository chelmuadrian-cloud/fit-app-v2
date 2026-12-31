/* Moteur 3D de fit-app : un corps, 25 os, des poses et du matériel. Dépend de three.js r128 et de corps.js */
(()=>{
const T=THREE,C=window.CORPS,V3=T.Vector3,v=(x=0,y=0,z=0)=>new V3(x,y,z),X=v(1,0,0),Y=v(0,1,0),Z=v(0,0,1);
const dec=(s,A)=>{const b=atob(s),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return A?new A(u.buffer):u};
const bi=Object.fromEntries(C.bones.map((b,i)=>[b,i])),NB=C.bones.length,mi=Object.fromEntries(C.mus.map((b,i)=>[b,i]));
/* ---- Surface lissée (une passe de Catmull-Clark) ---- */
const Q=dec(C.ix,Uint16Array),lab=dec(C.lab),si=dec(C.si),sw=dec(C.sw),N0=lab.length,NF=Q.length/4;
const em=new Map(),E=[];const eid=(a,b,f)=>{const k=a<b?a*65536+b:b*65536+a;let e=em.get(k);if(e===undefined){e=E.length;em.set(k,e);E.push([a,b,f,-1])}else E[e][3]=f;return e};
const FE=new Uint32Array(NF*4);for(let f=0;f<NF;f++)for(let k=0;k<4;k++)FE[f*4+k]=eid(Q[f*4+k],Q[f*4+(k+1)%4],f);
const NE=E.length,NT=N0+NE+NF,idx=new Uint32Array(NF*24);
for(let f=0,o=0;f<NF;f++)for(let k=0;k<4;k++){const a=Q[f*4+k],b=N0+FE[f*4+k],c=N0+NE+f,d=N0+FE[f*4+(k+3)%4];idx.set([a,b,c,a,c,d],o);o+=6}
const QT=dec(C.it,Uint16Array),uv0=dec(C.uv,Uint16Array),NU=uv0.length/2,ut=new Map(),UE=[];const ue=(a,b,e)=>{const k=a<b?a*65536+b:b*65536+a;let x=ut.get(k);if(x===undefined){x=UE.length;ut.set(k,x);UE.push([a,b,e])}return x};
const UF=new Uint32Array(NF*4);for(let f=0;f<NF;f++)for(let k=0;k<4;k++)UF[f*4+k]=ue(QT[f*4+k],QT[f*4+(k+1)%4],FE[f*4+k]);
const NR=NU+UE.length+NF,mp=new Uint32Array(NR),UV=new Float32Array(NR*2);for(let i=0;i<NF*4;i++)mp[QT[i]]=Q[i];for(let i=0;i<NU*2;i++)UV[i]=uv0[i]/65535;
UE.forEach(([a,b,e],i)=>{mp[NU+i]=N0+e;for(let k=0;k<2;k++)UV[(NU+i)*2+k]=(UV[a*2+k]+UV[b*2+k])/2});for(let f=0;f<NF;f++){const o=NU+UE.length+f;mp[o]=N0+NE+f;for(let k=0;k<2;k++)UV[o*2+k]=(UV[QT[f*4]*2+k]+UV[QT[f*4+1]*2+k]+UV[QT[f*4+2]*2+k]+UV[QT[f*4+3]*2+k])/4}
const idr=new Uint32Array(NF*24);for(let f=0,o=0;f<NF;f++)for(let k=0;k<4;k++){const a=QT[f*4+k],b=NU+UF[f*4+k],c=NU+UE.length+f,d=NU+UF[f*4+(k+3)%4];idr.set([a,b,c,a,c,d],o);o+=6}
const spread=(a,n)=>{const o=new a.constructor(NR*n);for(let i=0;i<NR;i++)for(let k=0;k<n;k++)o[i*n+k]=a[mp[i]*n+k];return o};
function lin(src,n){const o=new Float32Array(NT*n);for(let i=0;i<N0*n;i++)o[i]=src[i];E.forEach(([a,b],e)=>{for(let k=0;k<n;k++)o[(N0+e)*n+k]=(src[a*n+k]+src[b*n+k])/2});for(let f=0;f<NF;f++)for(let k=0;k<n;k++)o[(N0+NE+f)*n+k]=(src[Q[f*4]*n+k]+src[Q[f*4+1]*n+k]+src[Q[f*4+2]*n+k]+src[Q[f*4+3]*n+k])/4;return o}
function cc(p){const o=lin(p,3),fp=i=>(N0+NE+i)*3,R=new Float32Array(N0*3),S=new Float32Array(N0*3),n=new Uint16Array(N0),bd=new Uint8Array(N0);
 E.forEach(([a,b,f,g],e)=>{for(let k=0;k<3;k++){const m=(p[a*3+k]+p[b*3+k])/2;S[a*3+k]+=m;S[b*3+k]+=m;if(g>=0)o[(N0+e)*3+k]=(m*2+o[fp(f)+k]+o[fp(g)+k])/4}n[a]++;n[b]++;if(g<0)bd[a]=bd[b]=1});
 for(let f=0;f<NF;f++)for(let q=0;q<4;q++)for(let k=0;k<3;k++)R[Q[f*4+q]*3+k]+=o[fp(f)+k];
 for(let i=0;i<N0;i++)if(!bd[i]&&n[i])for(let k=0;k<3;k++)o[i*3+k]=(R[i*3+k]/n[i]+2*S[i*3+k]/n[i]+(n[i]-3)*p[i*3+k])/n[i];return o}
const nb=new Uint8Array(N0);E.forEach(([a,b])=>{nb[a]++;nb[b]++});
// Alterner deux tableaux pour toutes les passes. Garder la source intacte et le même ordre d’addition.
const soft=(s,n,k=2)=>{
 let a=s,t=new Float32Array(N0*n);
 while(k--){
  t.fill(0);
  for(let i=0;i<NE;i++){
   const p=E[i][0]*n,q=E[i][1]*n;
   for(let j=0;j<n;j++){t[p+j]+=a[q+j];t[q+j]+=a[p+j]}
  }
  for(let i=0;i<N0;i++)for(let j=i*n;j<(i+1)*n;j++)t[j]=nb[i]?a[j]*.4+t[j]/nb[i]*.6:a[j];
  const ancien=a;a=t;if(k)t=ancien===s?new Float32Array(N0*n):ancien;
 }
 return a
};
const groove=new Float32Array(N0);E.forEach(([a,b])=>{if(lab[a]!=lab[b]&&(lab[a]||lab[b]))groove[a]=groove[b]=1});
const dense=new Float32Array(N0*NB);for(let i=0;i<N0;i++)for(let k=0;k<4;k++)dense[i*NB+si[i*4+k]]+=sw[i*4+k]/255;
{const ph=dec(C.ph,Int16Array),hy=C.jh[bi.thighL][1];for(let i=0;i<N0;i++){let k=(ph[i*3+1]/8000-hy-.005)/.075;k=Math.max(0,Math.min(1,k));k=k*k*(3-2*k);for(const S of'LR'){const j=i*NB+bi['thigh'+S],m=dense[j]*k;dense[j]-=m;dense[i*NB+bi.pelvis]+=m}}}
{const ph=dec(C.ph,Int16Array),hy=C.jh[bi.thighL][1],d2=soft(dense,NB,26),d3=soft(d2,NB,14),f=(a,b,x)=>{x=Math.max(0,Math.min(1,(x-a)/(b-a)));return x*x*(3-2*x)};for(let i=0;i<N0;i++){const x=Math.abs(ph[i*3]/8000),y=ph[i*3+1]/8000,k=f(hy-.20,hy-.13,y)*(1-f(hy-.02,hy+.05,y))*(1-f(.05,.11,x));const k3=f(hy-.24,hy-.15,y)*(1-f(hy+.06,hy+.13,y));if(k3>0&&x<.27)for(let j=0;j<NB;j++)dense[i*NB+j]+=(d3[i*NB+j]-dense[i*NB+j])*k3;if(k>0)for(let j=0;j<NB;j++)dense[i*NB+j]+=(d2[i*NB+j]-dense[i*NB+j])*k}}
const W=lin(dense,NB),SI=new Uint8Array(NT*4),SW=new Float32Array(NT*4);
for(let i=0;i<NT;i++){const a=[];for(let b=0;b<NB;b++)if(W[i*NB+b]>.004)a.push([W[i*NB+b],b]);a.sort((x,y)=>y[0]-x[0]);a.length=Math.min(4,a.length);const s=a.reduce((x,y)=>x+y[0],0);a.forEach(([w,b],k)=>{SI[i*4+k]=b;SW[i*4+k]=w/s})}
const SIr=spread(SI,4),SWr=spread(SW,4);
/* ---- Matière : peau, tenue, muscles en trois couleurs. Elles se distinguent entre elles et de tous les teints, même pour les daltoniens ; les mêmes que MUSCLES_3D dans src/scene3d.ts ---- */
const TX={},tl=new T.TextureLoader(),tex=n=>{if(TX[n])return TX[n].t;const o=TX[n]={};o.p=new Promise(ok=>{o.t=tl.load((window.FIT3D_BASE||'')+n+'.webp',ok,undefined,ok)});o.t.encoding=T.sRGBEncoding;o.t.flipY=n.startsWith('peau');o.t.anisotropy=4;return o.t};
const uni={uK:{value:new V3(0,1,0)},uB:{value:0},uZ:{value:1},uP:{value:1},uV:{value:0},c1:{value:new T.Color('#ee8a24')},c2:{value:new T.Color('#3e7090')},c3:{value:new T.Color('#efe6bd')},uCo:{value:1},cH:{value:new T.Color(.013,.015,.019)},cB:{value:new T.Color(.013,.015,.019)},cL:{value:new T.Color('#3fd6cd')},cP:{value:new T.Color('#fff')},uT:{value:0},uNu:{value:0}};
const VET=`float BAS(vec3 p){return min(min(HY+.095-p.y,p.y-CUI),.27-abs(p.x));}float HAUT(vec3 p){float x=abs(p.x),d=p.z>-.01?PRO:DOS;vec2 e=(vec2(x,p.y)-vec2(0.,SY+.060))/vec2(ENC,d),m=(vec2(x,p.y)-vec2(SX+.030,SY-.018))/vec2(EMM,.112);float a=(length(e)-1.)*min(ENC,d)*.9,b=(length(m)-1.)*EMM*.9;return min(min(min(a,b),min(p.y-ARR,SY+.11-p.y)),LAR-x);}\n`;
const vetc=(s,q)=>{const J=C['j'+s],hy=J[bi.thighL][1],ky=J[bi.shinL][1],sy=J[bi.uarmL][1],sx=J[bi.uarmL][0],f=n=>'('+n.toFixed(4)+')',h=s=='h';return q.replace(/\bHY\b/g,f(hy)).replace(/\bCUI\b/g,f(ky+(hy-ky)*.17)).replace(/\bSY\b/g,f(sy)).replace(/\bSX\b/g,f(sx)).replace(/\bPRO\b/g,f(h?.150:.128)).replace(/\bDOS\b/g,f(h?.095:.090)).replace(/\bENC\b/g,f(h?.084:.078)).replace(/\bEMM\b/g,f(h?.074:.068)).replace(/\bARR\b/g,f(h?hy+.070:sy-.235)).replace(/\bLAR\b/g,f(sx+.012))};
const peau=s=>{const m=new T.MeshStandardMaterial({color:'#fff',roughness:.56,metalness:0,skinning:true,map:tex('peau_'+s)});m.onBeforeCompile=q=>{Object.assign(q.uniforms,uni);
 q.vertexShader=VET+'attribute vec3 aM;attribute vec4 aC;attribute float aF;attribute float aK;attribute float aH;varying float vH;uniform float uNu;varying vec3 vP;uniform float uP,uZ;varying vec3 vM;varying vec4 vC;varying float vF;varying float vK;uniform float uV;varying float vT;\n'+q.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvP=position;vH=aH;vM=aM*uZ;vec4 a2=vec4((.5+clamp(BAS(position)/.03,-.5,.5))*(1.-uNu),(.5+clamp(HAUT(position)/.03,-.5,.5))*(1.-uNu),aC.zw);vC=aC;vF=aF;vK=aK;vT=uV*smoothstep(-.004,.004,(position.y>1.2?COU-position.y:1.))*smoothstep(-.004,.004,MAIN-abs(position.x));transformed+=objectNormal*(.0060*smoothstep(.50,.92,max(a2.x,a2.y))-.010*smoothstep(ANK+.006,ANK-.012,position.y)+smoothstep(.02,.06,abs(position.x))*uZ*uP*(.0055*smoothstep(.2,1.,aM.x)+.0025*smoothstep(.2,1.,aM.y))+.0012*sin(position.y*150.+sin(position.x*46.)*2.2+position.z*30.)*smoothstep(.5,.9,a2.x)*0.);');
 q.fragmentShader=VET+'varying vec3 vP;uniform vec3 uK;varying float vH;uniform float uNu,uT;uniform vec3 cP;float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}varying float vT;varying float vK;varying vec3 vM;varying vec4 vC;varying float vF;uniform float uP;uniform vec3 c1,c2,c3,cH,cB,cL;uniform float uCo;float g1,g2,g3,gt;\n'+q.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
 if(vH>.5)discard;vec3 b=diffuseColor.rgb;/* teint : le dessin de la peau garde ses détails, sa couleur moyenne devient celle choisie */b=mix(b,min(vec3(.90),pow(b/vec3(.39,.156,.074),vec3(.72))*cP),uT);vec4 v2=vec4((.5+clamp(BAS(vP)/.03,-.5,.5))*(1.-uNu),(.5+clamp(HAUT(vP)/.03,-.5,.5))*(1.-uNu),vC.zw);
 g1=smoothstep(.44,.60,vM.x);g2=smoothstep(.44,.60,vM.y)*(1.-g1);g3=smoothstep(.25,.95,vM.z)*(1.-g1)*(1.-g2);g1*=uCo;g2*=uCo;g3*=uCo;
 float vet=smoothstep(.485,.515,max(v2.x,v2.y)),cha=smoothstep(.35,.5,vC.z);gt=max(max(vT,cha),vet);
 float big=n3(vP*38.),mid2=n3(vP*150.);
 b=mix(vec3(dot(b,vec3(.3,.6,.1))),b,.80)*vec3(.95,.96,1.02);b*=.96+.05*big+.04*mid2;b=mix(b,b*vec3(1.04,.92,.88),smoothstep(.45,.8,n3(vP*14.+7.))*.35);
 b*=mix(vec3(1.),vec3(.62,.50,.45),clamp(vK*7.,0.,1.))*(1.+clamp(-vK*2.,0.,.14));
 /* ombre du tissu pose sur la peau */b*=1.-.45*smoothstep(.22,.47,max(v2.x,v2.y))*(1.-gt);
 /* tissu : maille, coutures, ceinture */vec2 mq=abs(fract(vec2(vP.y,vP.x+vP.z)*400.)-.5)*2.;float ma=mix(.5,mq.x*mq.y*1.6,clamp(1.6-(fwidth(vP.y)+fwidth(vP.x+vP.z))*700.,0.,1.));
 vec3 t0=mix(cH,cB,step(v2.x,v2.y))*(.80+.40*ma);float cot=smoothstep(.0016,.0006,abs(abs(vP.z-(SEAM))-.0014))*step(.10,abs(vP.x))*step(.5,v2.x);t0*=1.-.45*cot;
 float cei=smoothstep(WAIST-.034,WAIST-.032,vP.y)*step(.5,v2.x),our=smoothstep(.53,.60,max(v2.x,v2.y))-smoothstep(.72,.75,max(v2.x,v2.y));t0*=1.+.35*our;t0=mix(t0,cH*1.7*(.8+.4*step(.5,fract(vP.y*380.))),cei);
 float lis2=smoothstep(.0012,.0004,abs(vP.y-(WAIST-.017))-.0028)*cei;t0=mix(t0,cL,lis2);
 // Rougeurs locales, tons chauds des lèvres et peau moins uniforme.
 b*=mix(vec3(1.),vec3(1.06,.91,.89),vC.x);
 b*=mix(vec3(1.),vec3(1.04,.72,.74),vC.y);
 b=mix(b,t0,gt);
 float fi=.5+.5*sin(vF*520.+2.*n3(vP*60.));fi=mix(.5,fi,clamp(1.5-fwidth(vF*520.)*.7,0.,1.));float rel=(1.-.42*smoothstep(.25,.95,vC.w))*(1.-.5*clamp(vK*8.,0.,1.));
 float bord=smoothstep(.40,.95,vM.x);b=mix(b,c1*rel*mix(.62,1.,bord)*(.80+.20*fi),g1*mix(.80,.95,uP)*(1.-cei));
 b=mix(b,c2*rel*(.84+.16*fi),g2*.85*(1.-cei));b=mix(b,c3*rel,g3*mix(.80,.61,gt)*(1.-cei));
 b=mix(b,vec3(.012,.013,.015),cha);diffuseColor.rgb=b;`)
 .replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(.59-.15*vC.y,.95,gt);roughnessFactor=mix(roughnessFactor,.80,max(g1,g2)*.8);')
 .replace('#include <normal_fragment_maps>','{float px=fwidth(vP.y)+1e-6,gtw=smoothstep(.1,.9,max(v2.x,v2.y));float por=(n3(vP*1500.)*.00007*clamp(1.4-px*1500.*.55,0.,1.)+n3(vP*420.)*.00010*clamp(1.4-px*420.*.55,0.,1.)+n3(vP*60.)*.00042)*(1.-gtw)+gtw*(ma*.00010+n3(vP*vec3(55.,20.,55.))*.0026);vec3 vx=dFdx(-vViewPosition),vy=dFdy(-vViewPosition),R1=cross(vy,normal),R2=cross(normal,vx);float de=dot(vx,R1);vec3 gr=sign(de)*(dFdx(por)*R1+dFdy(por)*R2);normal=normalize(abs(de)*normal-gr);}').replace('#include <lights_fragment_end>','#include <lights_fragment_end>\nreflectedLight.directSpecular*=mix(.50+.19*vC.y,.16,gt);reflectedLight.indirectSpecular*=.25;float nl=dot(geometry.normal,uK);reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(.13,.035,.015)*(1.-gt)*(1.-g1)*(1.-g2)*smoothstep(-.42,.02,nl)*smoothstep(.42,.02,nl);').replace('#include <emissivemap_fragment>','float gg=max(g1,max(g2,g3));vec3 vn=normalize(vViewPosition);float fr=pow(1.-saturate(dot(vn,normalize(vNormal))),3.);totalEmissiveRadiance+=(1.-cei)*(c1*g1*(.02+.20*uP)+c2*g2*(.02+.07*uP)+c3*g3*.012)+(1.-gg)*mix(vec3(.10,.035,.015),vec3(.02,.03,.04),gt)*fr;')};const o0=m.onBeforeCompile;m.onBeforeCompile=q=>{o0(q);q.vertexShader=q.vertexShader.replace(/ANK/g,(C['j'+s][bi.footL][1]).toFixed(4)).replace('COU',(C['j'+s][3][1]+.035).toFixed(4)).replace('MAIN',(C['j'+s][bi.handL][0]-.01).toFixed(4))};const o1=m.onBeforeCompile;m.onBeforeCompile=q=>{o1(q);q.vertexShader=vetc(s,q.vertexShader);q.fragmentShader=vetc(s,q.fragmentShader).replace(/WAIST/g,(C['j'+s][bi.thighL][1]+.090).toFixed(4)).replace('SEAM',(C['j'+s][bi.thighL][2]-.012).toFixed(4))};m.customProgramCacheKey=()=>'peau7'+s;return m};
const pmat={cheveux:s=>new T.MeshStandardMaterial({map:tex('cheveux_'+s),alphaTest:.22,alphaToCoverage:true,side:T.DoubleSide,roughness:.82,envMapIntensity:.45,color:s=='f'?'#dccbbb':'#e6dfd8',skinning:true}),chaussures:()=>new T.MeshStandardMaterial({map:tex('chaussures'),side:T.DoubleSide,roughness:.6,skinning:true}),yeux:()=>{
 const m=new T.MeshStandardMaterial({map:tex('yeux'),alphaTest:.5,roughness:.29,skinning:true});
 m.onBeforeCompile=q=>{
  // Deux iris sur la même planche. Le reflet s'estompe à distance.
  q.fragmentShader=q.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
   vec2 p=(vUv-(vUv.x<.5?vec2(.292,.709):vec2(.705,.294)))*10.7;
   float r=length(p), iris=1.-smoothstep(.86,1.08,r);
   float stries=dot(diffuseColor.rgb,vec3(.52,.32,.16));
   vec3 brun=vec3(.044,.018,.009)+stries*vec3(.54,.32,.14);
   brun*=.70+.58*smoothstep(-.4,.64,p.y);
   brun*=1.-.67*smoothstep(.74,.99,r);
   brun=mix(vec3(.007,.004,.002),brun,smoothstep(.30,.45,r));
   diffuseColor.rgb=mix(diffuseColor.rgb*vec3(.77,.81,.84),brun,iris);
  `).replace('#include <emissivemap_fragment>',`
   float pixel=length(fwidth(p));
   float point=length(p-vec2(-.26,-.24));
   float reflet=1.-smoothstep(.055,.145+min(pixel*.3,.10),point);
   totalEmissiveRadiance+=vec3(.77,.76,.64)*reflet*(1.-smoothstep(.45,1.25,pixel));
   totalEmissiveRadiance+=diffuseColor.rgb*.12;
  `);
 };
 return m
},sourcils:s=>new T.MeshStandardMaterial({map:tex('sourcils_'+s),color:'#6b5546',transparent:true,depthWrite:false,roughness:.9,skinning:true,polygonOffset:true,polygonOffsetFactor:-2}),cils:s=>new T.MeshStandardMaterial({map:tex('cils_'+s),color:'#221a16',transparent:true,depthWrite:false,side:T.DoubleSide,skinning:true})};
/* Sens des fibres de chaque muscle, au repos */
const FI={pec:[1,.25,0],dav:[.6,-1,0],dla:[.6,-1,0],dar:[.6,-1,0],bic:[.68,-.73,0],tri:[.68,-.73,0],avb:[.55,-.6,.6],abd:[0,1,0],obl:[.5,1,0],tra:[1,.5,0],rho:[1,.35,0],dor:[.8,1,0],lom:[0,1,0],fes:[1,-.8,0],moy:[.2,1,0],qua:[.12,-1,0],isc:[.12,-1,0],add:[.35,-1,0],mol:[0,1,0],tib:[0,1,0],cou:[0,1,0]};
const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,skinning:true});
/* ---- Corps ---- */
const mat3=(d,h)=>{const e=v().crossVectors(d,h).normalize(),k=v().crossVectors(e,d).normalize();return new T.Matrix4().makeBasis(d.clone().normalize(),k,e)};
const quat=(d,h,d0,h0)=>new T.Quaternion().setFromRotationMatrix(mat3(d,h).multiply(mat3(d0,h0).transpose()));
const qa=(a,g)=>new T.Quaternion().setFromAxisAngle(a,g*Math.PI/180);
const GR={a:9,b:104,c:86,t:25,t1:75,l:.86,p:.038};
const TAIL=[1.443,-.085];
const lisse=(s,p)=>{const J=C['j'+s],sy=J[bi.uarmL][1],sx=J[bi.uarmL][0],q=soft(p,3,5),q2=soft(q,3,11),o=p.slice(),f=(a,b,x)=>{x=Math.max(0,Math.min(1,(x-a)/(b-a)));return x*x*(3-2*x)},ar=new Float32Array(N0),rg=[];for(let i=0;i<NF;i++){const g=n=>[0,1,2].map(j=>p[Q[i*4+n]*3+j]),a=g(0),b=g(1),c=g(2),d=g(3),u=c.map((x,j)=>x-a[j]),v2=d.map((x,j)=>x-b[j]),S2=Math.hypot(u[1]*v2[2]-u[2]*v2[1],u[2]*v2[0]-u[0]*v2[2],u[0]*v2[1]-u[1]*v2[0])/8;for(let n=0;n<4;n++)ar[Q[i*4+n]]+=S2}for(let i=0;i<N0;i++)if(p[i*3+2]>0&&p[i*3+1]>sy-.30&&p[i*3+1]<sy+.05&&Math.abs(p[i*3])<sx+.03)rg.push(i);for(let i=0;i<N0;i++){const x=Math.abs(p[i*3]),y=p[i*3+1],k=f(sy-.24,sy-.19,y)*(1-f(sy-.075,sy-.035,y))*(1-f(sx-.010,sx+.02,x))*(p[i*3+2]>0?1:0);if(s=='f'&&k>0){let a=0,b=0,c=0,t=0;const X0=p[i*3],Y0=p[i*3+1],Z0=p[i*3+2];for(const j of rg){const dx=p[j*3]-X0,dy=p[j*3+1]-Y0,dz=p[j*3+2]-Z0,w=ar[j]*Math.exp(-(dx*dx+dy*dy+dz*dz)/.00125);a+=w*p[j*3];b+=w*p[j*3+1];c+=w*p[j*3+2];t+=w}q[i*3]=a/t;q[i*3+1]=b/t;q[i*3+2]=c/t+.004}{const hy=J[bi.thighL][1],z=p[i*3+2],c=f(hy-.13,hy-.07,y)*(1-f(hy+.15,hy+.20,y))*(1-f(.035,.075,x))*(z<.02?.5:0);for(let j=0;j<3;j++)o[i*3+j]+=(q2[i*3+j]-p[i*3+j])*c}for(let j=0;j<3;j++)o[i*3+j]+=(q[i*3+j]-p[i*3+j])*k}return o};
/* Une seule fois au chargement des deux coiffures de base. Garder la
   racine en place pour le raccord avec le front et les couvre-chefs. */
const volumeCheveux=(s,p)=>{
 for(let i=0;i<p.length;i+=3){
  const x=p[i],y=p[i+1],z=p[i+2];
  if(s==='h'){
   const hauteur=T.MathUtils.smoothstep(y,1.691,1.751);
   const front=T.MathUtils.smoothstep(z,.016,.142);
   const ondulation=Math.sin(241*x+42*y+Math.cos(z*75))+.55*Math.sin(456*x-130*z);
   p[i+1]+=hauteur*(.007+front*(.008+ondulation*.004));
   p[i+2]+=hauteur*front*(.003+ondulation*.0026);
   p[i]-=.009*hauteur*front;
  }else{
   const queue=(1-T.MathUtils.smoothstep(z,-.064,-.035))*(1-T.MathUtils.smoothstep(y,1.395,1.455));
   p[i]*=1+.58*queue;
   p[i+2]+=.006*queue*Math.sin(y*33);
   p[i+1]+=.006*T.MathUtils.smoothstep(y,1.548,1.614);
  }
 }
};
const paupieres=(s,p)=>{
 if(s!=='f')return;
 for(let i=0;i<p.length;i+=3){
  const x=Math.abs(p[i]),dy=p[i+1]-1.5045;
  if(x<.007||x>.056||Math.abs(dy)>.018||p[i+2]<.110)continue;
  p[i+1]-=dy*.17*(1-T.MathUtils.smoothstep(Math.abs(dy),.006,.018))*T.MathUtils.smoothstep(x,.007,.017);
 }
};
/* Les repères sont en mètres dans le maillage au repos. La bouche et
   les joues évoluent ensemble avant subdivision et calcul des normales. */
const modeler=(s,p)=>{
 paupieres(s,p);
 const homme=s==='h',oeil=homme?1.639:1.5045,bouche=oeil-(homme?.072:.0615),front=homme?.146:.130;
 const J=C['j'+s],ep=J[bi.uarmL],cloche=x=>Math.max(0,1-x*x)**2;
 for(let i=0;i<p.length;i+=3){
  const x=Math.abs(p[i]),y=p[i+1],z=p[i+2];
  // Départ du bras plus bas et pente de l'épaule continue sous la manche.
  if(y<ep[1]+.095){
   const pente=cloche((x-ep[0]-.012)/.136)*cloche((y-ep[1]-.030)/.164);
   p[i+1]-=pente*(homme?.016:.011);
   p[i]-=Math.sign(p[i])*.006*pente;
   continue;
  }
  if(z<front-.053||y>oeil-.008||y<bouche-.048)continue;
  const coin=T.MathUtils.smoothstep(x,.007,.030)*(1-T.MathUtils.smoothstep(x,.030,.052))*cloche((y-bouche)/.030);
  const joue=cloche((x-.039)/.032)*cloche((y-oeil+.039)/.030);
  const k=Math.min(1,(z-front+.053)/.038);
  p[i+1]+=k*(coin*.0051+joue*.0012-(y-bouche)*.20*cloche((y-bouche)/.021)*cloche(x/.038));
  p[i]+=Math.sign(p[i])*k*(coin*.0024+joue*.0009);
  p[i+2]+=k*(joue*.0016-coin*.0020-.002*cloche((y-bouche)/.018)*cloche(x/.024));
 }
};
/* aC.xy : teint local. aC.zw : chaussures et creux des muscles. */
const carnation=(s,P,c)=>{
 const homme=s==='h',oeil=homme?1.639:1.5045,front=homme?.146:.130;
 const doux=t=>Math.max(0,1-t*t)**2;
 for(let i=0;i<NT;i++){
  const x=Math.abs(P[3*i]),y=P[3*i+1]-oeil,z=P[3*i+2]-front;
  if(z<-.065||y<-.125||y>.026)continue;
  const face=Math.min(1,(z+.065)/.040),pommette=doux((x-.040)/.034)*doux((y+.032)/.031);
  const nez=doux(x/.020)*doux((y+.038)/.021);
  const bouche=y+(homme?.072:.0615)-.005*doux((x-.026)/.025);
  c[4*i]=face*(pommette+.50*nez);
  c[4*i+1]=face*doux(bouche/.014)*doux(x/.038);
 }
};
class Corps{constructor(s){const p16=dec(C['p'+s],Int16Array),p=lisse(s,Float32Array.from(p16,x=>x/8000)),g=new T.BufferGeometry();
 modeler(s,p);
 const P=cc(p),gn=new T.BufferGeometry();gn.setAttribute('position',new T.BufferAttribute(P,3));gn.setIndex(new T.BufferAttribute(idx,1));gn.computeVertexNormals();const Nn=gn.attributes.normal.array,A=(n,a,k)=>g.setAttribute(n,new T.BufferAttribute(a,k));
 const nf=soft(Nn.subarray(0,N0*3),3,8),af=new Float32Array(N0);for(let i=0;i<N0;i++){const f=FI[C.mus[lab[i]]];if(f){const d=v(f[0]*(p[i*3]>=0?1:-1),f[1],f[2]).normalize(),n=v(nf[i*3],nf[i*3+1],nf[i*3+2]).normalize(),c=v().crossVectors(d,n).normalize();af[i]=c.x*p[i*3]+c.y*p[i*3+1]+c.z*p[i*3+2]}}
 A('position',spread(P,3),3);A('normal',spread(Float32Array.from(Nn),3),3);A('uv',UV,2);g.setIndex(new T.BufferAttribute(idr,1));A('skinIndex',SIr,4);A('skinWeight',SWr,4);
 const fc=new Float32Array(NT*4),creux=lin(soft(groove,1,3),1);
 const cheville=C['j'+s][bi.footL][1];
 for(let i=0;i<NT;i++){
  const x=Math.abs(P[i*3]),y=P[i*3+1];
  fc[i*4+3]=creux[i];
  fc[i*4+2]=x<.30&&y<cheville+.12?Math.max(0,Math.min(1,.5+(cheville+.048-y)/.03)):0;
 }
 carnation(s,P,fc);
 A('aC',spread(fc,4),4);const cav=new Float32Array(NT),cn=new Uint16Array(NT);for(let i=0;i<idx.length;i+=3)for(let k=0;k<3;k++){const a=idx[i+k],b=idx[i+(k+1)%3];for(const[x,y]of[[a,b],[b,a]]){const dx=P[y*3]-P[x*3],dy=P[y*3+1]-P[x*3+1],dz=P[y*3+2]-P[x*3+2],L=Math.hypot(dx,dy,dz)||1;cav[x]+=(dx*Nn[x*3]+dy*Nn[x*3+1]+dz*Nn[x*3+2])/L;cn[x]++}}for(let i=0;i<NT;i++)cav[i]/=cn[i]||1;for(let t=0;t<2;t++){const o=new Float32Array(NT),c=new Uint16Array(NT);for(let i=0;i<idx.length;i+=3)for(let k=0;k<3;k++){const a=idx[i+k],b=idx[i+(k+1)%3];o[a]+=cav[b];o[b]+=cav[a];c[a]++;c[b]++}for(let i=0;i<NT;i++)cav[i]=cav[i]*.4+o[i]/(c[i]||1)*.6}
 this.P=P;this.N=Nn;A('aH',new Float32Array(NR),1);A('aK',spread(cav,1),1);A('aF',spread(lin(af,1),1),1);A('aM',new Float32Array(NR*3),3);this.P0=p;
 this.s=s;this.J=C['j'+s].map(a=>v(...a));if(s=='f')this.J.push(v(0,TAIL[0],TAIL[1]));this.g=new T.Group();this.b=[...C.bones,...(s=='f'?['tail']:[])].map((n,i)=>{const b=new T.Bone();b.position.copy(this.J[i]);this.g.add(b);return b});
 this.m=new T.SkinnedMesh(g,peau(s));this.m.customDepthMaterial=depth;this.m.castShadow=this.m.receiveShadow=true;this.m.frustumCulled=false;this.g.add(this.m);this.g.updateMatrixWorld(true);const sk=new T.Skeleton(this.b);this.m.bind(sk);
 for(const n in C.px[s]){const o=C.px[s][n],q=new T.BufferGeometry(),pp=Float32Array.from(dec(o.p,Int16Array),x=>x/16000),si2=dec(o.si).slice(),sw2=dec(o.sw).slice();if(n=='cheveux'&&s=='f')for(let i=0;i<pp.length/3;i++){const y=pp[i*3+1],z=pp[i*3+2],k=z<-.035?Math.min(1,Math.max(0,(TAIL[0]+.004-y)/.03)):0;if(k>0&&Math.abs(pp[i*3])<.06){si2.set([4,NB,0,0],i*4);sw2.set([Math.round(255*(1-k)),255-Math.round(255*(1-k)),0,0],i*4)}}
  if(n==='cils')paupieres(s,pp);
  if(n==='cheveux')volumeCheveux(s,pp);
  q.setAttribute('position',new T.BufferAttribute(pp,3));q.setAttribute('uv',new T.BufferAttribute(Float32Array.from(dec(o.u,Uint16Array),x=>x/65535),2));q.setIndex(new T.BufferAttribute(dec(o.i,Uint16Array),1));q.computeVertexNormals();q.setAttribute('skinIndex',new T.BufferAttribute(si2,4));q.setAttribute('skinWeight',new T.BufferAttribute(sw2,4,true));
  const h=new T.SkinnedMesh(q,pmat[n](s));h.bind(sk,this.m.bindMatrix);h.frustumCulled=false;h.castShadow=n=='chaussures'||n=='cheveux';h.receiveShadow=n!='cils'&&n!='sourcils';if(h.castShadow){const dm=n=='cheveux'?new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,skinning:true,map:tex('cheveux_'+s),alphaTest:.42}):depth;h.customDepthMaterial=dm}h.renderOrder=n=='cils'?3:n=='sourcils'?2:0;this.g.add(h);(this.px??={})[n]=h}
 const J=n=>this.J[bi[n]],D=(a,b)=>J(b).clone().sub(J(a));this.r={};for(const S of'LR'){const u=D('uarm'+S,'farm'+S),f=D('farm'+S,'hand'+S),t=D('thigh'+S,'shin'+S),k=D('shin'+S,'foot'+S);
  this.r[S]={u,f,h:v().crossVectors(u,f).normalize(),t,k,hx:X,kn:v(...C['k'+s][S=='L'?0:1]).normalize(),fd:D('hand'+S,'f3A'+S)}}
 this.La=this.r.L.u.length();this.Lf=this.r.L.f.length();this.Lt=this.r.L.t.length();this.Lk=this.r.L.k.length();this.ay=J('footL').y;
 }
 muscles(P,S,K=[]){const a=new Float32Array(N0*3),g=[P,S,K].map(x=>new Set(x.map(y=>mi[y])));for(let i=0;i<N0;i++)for(let k=0;k<3;k++)a[i*3+k]=g[k].has(lab[i])?1:0;const t=this.m.geometry.attributes.aM;t.array.set(spread(lin(soft(a,3,4),3),3));t.needsUpdate=true}
 ik(a,t,l1,l2,pole){const d=t.clone().sub(a);let D=d.length();const m=Math.min(D,(l1+l2)*.9985);d.normalize();const c=(l1*l1-l2*l2+m*m)/(2*m),h=Math.sqrt(Math.max(0,l1*l1-c*c)),o=pole.clone().addScaledVector(d,-pole.dot(d)).normalize();
  return{e:a.clone().addScaledVector(d,c).addScaledVector(o,h),w:a.clone().addScaledVector(d,m),h:v().crossVectors(o,d).normalize()}}
 set(n,p,q){const b=this.b[bi[n]];b.position.copy(p);b.quaternion.copy(q)}
 off(a,b,q){return this.J[bi[b]].clone().sub(this.J[bi[a]]).applyQuaternion(q)}
 solY(S,p){const J=n=>this.J[bi[n]],a=J('foot'+S),t=J('toe'+S),R=p*Math.PI/180,o=t.clone().sub(a),ty=o.y*Math.cos(R)-o.z*Math.sin(R);return p>0?t.y-ty:p<0?a.y*Math.cos(R)-.055*Math.sin(R):a.y}
 pose(P){ // P : hip [y,z], t inclinaison, tc buste, hd tête, mains, pieds
  const qp=qa(X,P.tp??P.t),qc=qa(X,P.t+(P.arc||0)),qs=qp.clone().slerp(qc,.5),J=n=>this.J[bi[n]],hipM=J('thighL').clone();hipM.x=0;const o=v(P.hx||0,P.hip[0],P.hip[1]);
  const pp=o.clone().add(J('pelvis').clone().sub(hipM).applyQuaternion(qp)),ps=pp.clone().add(this.off('pelvis','spine',qp)),pc=ps.clone().add(this.off('spine','chest',qs)),pn=pc.clone().add(this.off('chest','neck',qc)),qn=qa(X,(P.t+(P.arc||0))*.8+(P.hd||0)*.5),ph=pn.clone().add(this.off('neck','head',qn)),qh=qa(X,(P.t+(P.arc||0))*.62+(P.hd||0));
  this.set('pelvis',pp,qp);this.set('spine',ps,qs);this.set('chest',pc,qc);this.set('neck',pn,qn);this.set('head',ph,qh);if(this.s=='f'){const ba=v(0,0,-1).applyQuaternion(qh),up=v(0,1,0).applyQuaternion(qh),g=v(0,-1,0),k=g.dot(ba);if(k<.12)g.addScaledVector(ba,.12-k);if(g.length()<.5)g.addScaledVector(up,-.8);const u=g.dot(up);if(u>.55)g.addScaledVector(up,.55-u);g.normalize();/* couchée : la queue de cheval se pose sur le côté */if(P.nuque)g.lerp(v(...P.nuque).normalize(),P.nk??1).normalize();const hp=ph.clone().add(this.J[NB].clone().sub(J('head')).applyQuaternion(qh)),b=this.b[NB];b.position.copy(hp);const d0=v(0,-1,0).applyQuaternion(qh);b.quaternion.setFromUnitVectors(d0,g).multiply(qh)}const br=P.br||0;this.b[bi.chest].scale.set(1+.012*br,1+.004*br,1+.030*br);this.b[bi.spine].scale.set(1+.006*br,1,1+.016*br);this.w={L:{},R:{},chest:pc,qc,hip:o,neck:pn};
  for(const S of'LR'){const s=S=='L'?1:-1,r=this.r[S],w=this.w[S],side=S=='L'?0:1,pk=pc.clone().add(this.off('chest','clav'+S,qc)).add(v(0,.005*(P.br||0),0));
   const H={...P.hand[side]};if(H.loc){for(const k of['rel','pole','pal'])if(H[k])H[k]=v(...H[k]).multiply(v(1,1,1)).applyQuaternion(qc).toArray()}const sh0=pk.clone().add(this.off('clav'+S,'uarm'+S,qc)),up=v(0,1,0).applyQuaternion(qc),tg=H.abs?v(H.abs[0]*s,H.abs[1],H.abs[2]):sh0.clone().add(v(H.rel[0]*s,H.rel[1],H.rel[2])),el=H.cl??tg.clone().sub(sh0).normalize().dot(up);w.cl=el;
   const qk=qa(v(0,0,1).applyQuaternion(qc),s*Math.max(0,el+.15)*26*(H.shr??1)).multiply(qc),sh=pk.clone().add(this.off('clav'+S,'uarm'+S,qk));this.set('clav'+S,pk,qk);
   const pl=v(H.pole[0]*s,H.pole[1],H.pole[2]),t0=H.abs?tg.clone():sh.clone().add(v(H.rel[0]*s,H.rel[1],H.rel[2]));if(H.ax!=null)t0.x=H.ax*s;const t1=t0.clone(),cu=H.curl??1;
   for(let it=0;it<(H.g?5:1);it++){const a=this.ik(sh,t1,this.La,this.Lf,pl),du=a.e.clone().sub(sh),df=a.w.clone().sub(a.e),h1=a.h,qu=quat(du,h1,r.u,r.h),qf0=quat(df,h1,r.f,r.h),dn=df.clone().normalize(),q0=n=>{const kq=r.kn.clone().applyQuaternion(n);return v().crossVectors(kq,this.off('hand'+S,'f3A'+S,n)).multiplyScalar(s)};
   let roll=0;if(H.pal){const a0=q0(qf0),b0=v(H.pal[0]*s,H.pal[1],H.pal[2]);for(const x of[a0,b0]){x.addScaledVector(dn,-x.dot(dn)).normalize()}roll=Math.atan2(v().crossVectors(a0,b0).dot(dn),a0.dot(b0))*180/Math.PI}
   const qf=qa(dn,roll*.5).multiply(qf0),qhd=qa(dn,roll).multiply(qf0);
   this.set('uarm'+S,sh,qu);this.set('farm'+S,a.e,qf);if(H.flat){const fd=r.fd.clone().normalize(),kn=r.kn,pn=v().crossVectors(kn,fd).multiplyScalar(s);qhd.slerp(quat(v(.12*s,H.flat>1?-.75:-.06,1),v(0,-1,-.01),fd,pn),H.fk??1)}
   if(H.kn){/* la main s'aligne sur l'axe tenu */const k0=r.kn.clone().applyQuaternion(qhd),k1=v(...H.kn);if(k0.dot(k1)<0)k1.negate();const ang=k0.angleTo(k1),qk2=new T.Quaternion().setFromUnitVectors(k0.normalize(),k1.normalize());qhd.premultiply(new T.Quaternion().slerp(qk2,Math.min(1,1.05/Math.max(ang,.01))*(H.kf??1)))}
   if(H.wr){/* le poignet plie : positif, vers la paume */qhd.premultiply(qa(r.kn.clone().applyQuaternion(qhd).normalize(),s*H.wr))}
   this.set('hand'+S,a.w,qhd);
   const kn=r.kn.clone().applyQuaternion(qhd),pa=a.w.clone().add(this.off('hand'+S,'f3A'+S,qhd)),q1=qa(kn,s*cu*GR.a).multiply(qhd),q2=qa(kn,s*cu*GR.b).multiply(q1),q3=qa(kn,s*cu*GR.c).multiply(q2);for(const f of'2345'){const A='f'+f+'A'+S,Bb='f'+f+'B'+S,Cc='f'+f+'C'+S,o1=a.w.clone().add(this.off('hand'+S,A,qhd)),o2=o1.clone().add(this.off(A,Bb,q1));this.set(A,o1,q1);this.set(Bb,o2,q2);this.set(Cc,o2.clone().add(this.off(Bb,Cc,q2)),q3)}
   const pt=a.w.clone().add(this.off('hand'+S,'thumb'+S,qhd));const ct=H.th??cu;this.set('thumb'+S,pt,qa(kn,s*ct*GR.t).multiply(qa(this.off('hand'+S,'f3A'+S,qhd).normalize(),s*ct*GR.t1)).multiply(qhd));
   const palm=v().crossVectors(kn,this.off('hand'+S,'f3A'+S,qhd)).multiplyScalar(s).normalize();w.sh=sh;w.el=a.e;w.hand=a.w;w.g=a.w.clone().lerp(pa,GR.l).addScaledVector(palm,H.gp??GR.p);w.palm=palm;w.kn=kn;w.df=dn;if(H.g)t1.add(t0).sub(w.g)}
   const L=P.foot[side],hp=o.clone().add(J('thigh'+S).clone().sub(hipM).applyQuaternion(qp)),ft=v((L.x)*s,L.free?L.y:Math.max(L.y,(L.base||0)+this.solY(S,L.p||0)),L.z),kp=v((L.out??.25)*s,L.ky??0,L.kz??1),l=this.ik(hp,ft,this.Lt,this.Lk,kp),dt=l.e.clone().sub(hp),dk=l.w.clone().sub(l.e);
   this.set('thigh'+S,hp,quat(dt,l.h,r.t,X));this.set('shin'+S,l.e,quat(dk,l.h,r.k,X));const yaw=(L.yaw??8)*s,qF=qa(X,L.p||0).premultiply(qa(Y,yaw));if(L.free)qF.copy(quat(dk,l.h,r.k,X)).multiply(qa(X,L.p||0));this.set('foot'+S,l.w,qF);
   const pT=l.w.clone().add(this.off('foot'+S,'toe'+S,qF));this.set('toe'+S,pT,L.free?qF:qa(X,-(L.p||0)*(L.p>0?1:0)*(L.tb??1)).premultiply(qF));w.kneeP=l.e;w.foot=l.w;w.toe=pT;w.sole=l.w.clone().add(v(0,-this.ay,.05).applyQuaternion(qF));w.qF=qF}
 }}
/* ---- Matériel ---- */
const mm=(c,r=.45,m=.1)=>new T.MeshStandardMaterial({color:c,roughness:r,metalness:m}),MA={steel:mm('#aebdc9',.28,.75),dark:mm('#1b3147',.55,.15),rub:mm('#0c1826',.75),pad:mm('#4a6a88',.6),yel:mm('#ffd21f',.5),wood:mm('#8a6a45',.7),rope:mm('#c9d6de',.8),band:mm('#ffd21f',.6)};
const mesh=(g,m,p,r)=>{const o=new T.Mesh(g,m);if(p)o.position.set(...p);if(r)o.rotation.set(...r);o.castShadow=o.receiveShadow=true;return o};
const box=(x,y,z,m,p,r)=>mesh(new T.BoxGeometry(x,y,z),m,p,r),cyl=(r,h,m,p,rot,r2)=>mesh(new T.CylinderGeometry(r2??r,r,h,28),m,p,rot);
const grp=(...a)=>{const g=new T.Group();a.forEach(o=>g.add(o));return g},link=(r,m)=>{const o=cyl(r,1,m);o.between=(a,b)=>{const d=b.clone().sub(a);o.position.copy(a).addScaledVector(d,.5);o.scale.set(1,d.length()||.001,1);o.quaternion.setFromUnitVectors(Y,d.normalize())};return o};
const R90=Math.PI/2,plates=(x,R)=>grp(cyl(R,.045,MA.dark,[x,0,0],[0,0,R90]),cyl(R*.62,.05,MA.pad,[x,0,0],[0,0,R90]),cyl(.045,.075,MA.steel,[x,0,0],[0,0,R90]),cyl(R*.8,.03,MA.dark,[x+Math.sign(x)*.045,0,0],[0,0,R90]));
const barre=R=>grp(cyl(.0145,1.75,MA.steel,null,[0,0,R90]),plates(.68,R),plates(-.68,R)),halt=()=>grp(cyl(.014,.23,MA.steel,null,[0,0,R90]),...[-1,1].flatMap(s=>[cyl(.052,.075,MA.dark,[s*.114,0,0],[0,0,R90]),cyl(.03,.082,MA.pad,[s*.114,0,0],[0,0,R90])])),
 kettle=()=>grp(mesh(new T.SphereGeometry(.09,28,20),MA.dark,[0,-.185,0]),mesh(new T.TorusGeometry(.062,.013,12,32),MA.steel,[0,-.062,0]),cyl(.055,.02,MA.pad,[0,-.27,0]));
const mid=w=>w.L.g.clone().add(w.R.g).multiplyScalar(.5);
const PROP={
 bar:()=>{const o=barre(.2);return[o,w=>{o.position.copy(mid(w))}]},
 barBack:()=>{const o=barre(.2);return[o,w=>{o.position.copy(w.L.sh).add(w.R.sh).multiplyScalar(.5).add(v(0,.075,-.085).applyQuaternion(w.qc))}]},
 barHip:()=>{const o=barre(.2);return[o,w=>{o.position.copy(w.hip).add(v(0,0,.168).applyQuaternion(w.qp))}]},
 dbs:(ax='z')=>{const a=halt(),b=halt();return[grp(a,b),w=>{[[a,w.L],[b,w.R]].forEach(([o,h])=>{o.position.copy(h.g);if(ax=='kn')o.quaternion.setFromUnitVectors(X,h.kn);else o.rotation.y=ax=='z'?R90:0})}]},
 kb:()=>{const o=kettle();return[o,w=>{o.position.copy(mid(w));const d=w.L.df.clone().add(w.R.df).normalize();o.quaternion.setFromUnitVectors(v(0,-1,0),d)}]},
 kbg:()=>{const o=grp(cyl(.016,.26,MA.steel),...[-1,1].flatMap(q=>[cyl(.075,.085,MA.dark,[0,q*.12,0]),cyl(.045,.092,MA.pad,[0,q*.12,0])]));return[o,w=>{o.position.copy(mid(w)).add(v(0,-.12,0))}]},
 kbs:()=>{const a=kettle(),b=kettle();a.children[1].rotation.y=b.children[1].rotation.y=R90;return[grp(a,b),w=>{a.position.copy(w.L.g);b.position.copy(w.R.g)}]},
 ball:()=>{const o=grp(mesh(new T.SphereGeometry(.155,36,24),MA.dark),mesh(new T.TorusGeometry(.1555,.005,8,48),MA.yel));return[o,(w,k,P)=>{if(P.ball)o.position.set(0,P.ball[0],P.ball[1]);else o.position.copy(mid(w))}]},
 bag:()=>{const o=grp(mesh(new T.CylinderGeometry(.1,.1,.62,28),MA.rub,null,[0,0,R90]),mesh(new T.SphereGeometry(.1,20,14),MA.rub,[.31,0,0]),mesh(new T.SphereGeometry(.1,20,14),MA.rub,[-.31,0,0]),cyl(.102,.05,MA.yel,[.18,0,0],[0,0,R90]),cyl(.102,.05,MA.yel,[-.18,0,0],[0,0,R90]));return[o,w=>{o.position.copy(w.neck).add(v(0,.030,-.150).applyQuaternion(w.qc))}]},
 pullbar:(y=2.2,z=0)=>[grp(cyl(.017,1.3,MA.steel,[0,y,z],[0,0,R90]),box(.06,.3,.06,MA.dark,[.68,y+.05,z]),box(.06,.3,.06,MA.dark,[-.68,y+.05,z])),()=>{}],
 band:(ax,ay,az)=>{const a=link(.009,MA.band),b=link(.009,MA.band),an=cyl(.03,.03,MA.dark,[ax,ay,az]);return[grp(a,b,an),w=>{const p=v(ax,ay,az);a.between(p,w.L.g);b.between(p,w.R.g)}]},
 bandF:()=>{const a=link(.009,MA.band),b=link(.009,MA.band);return[grp(a,b),w=>{a.between(v(w.L.foot.x+.035,.02,w.L.foot.z+.06),w.L.g);b.between(v(w.R.foot.x-.035,.02,w.R.foot.z+.06),w.R.g)}]}
};
/* ---- Scène ---- */
class Scene{constructor(transparent=true){const r=this.r=new T.WebGLRenderer({antialias:true,alpha:transparent,preserveDrawingBuffer:true,powerPreference:'low-power'});r.outputEncoding=T.sRGBEncoding;r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=.82;r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap;r.setClearColor(0,0);
 for(const k of['c1','c2','c3','cL'])uni[k].value.convertSRGBToLinear();Object.values(MA).forEach(m=>m.color.convertSRGBToLinear());
 const s=this.s=new T.Scene();s.add(new T.HemisphereLight('#cfe0ea','#2a2320',.36));const k=this.k=new T.DirectionalLight('#fff1dc',1.12);k.castShadow=true;k.shadow.mapSize.set(1024,1024);Object.assign(k.shadow.camera,{left:-1.6,right:1.6,top:1.9,bottom:-1.2,near:.5,far:9});k.shadow.bias=-.0006;k.shadow.normalBias=.012;s.add(k,k.target);
 this.rim=new T.DirectionalLight('#bfeef2',.55);s.add(this.rim,this.rim.target);this.fil=new T.DirectionalLight('#9fb4c5',.28);s.add(this.fil);
 const fl=mesh(new T.CircleGeometry(1.75,72),new T.MeshStandardMaterial({color:new T.Color('#123049').convertSRGBToLinear(),roughness:.95}),null,[-R90,0,0]);fl.castShadow=false;s.add(fl);this.fl=fl;const ring=mesh(new T.RingGeometry(1.72,1.75,96),new T.MeshBasicMaterial({color:new T.Color('#3fd6cd').convertSRGBToLinear()}),[0,.002,0],[-R90,0,0]);ring.castShadow=false;s.add(ring);this.ring=ring;
 this.dash=grp(...Array.from({length:9},()=>{const o=mesh(new T.PlaneGeometry(.5,.035),new T.MeshBasicMaterial({color:new T.Color('#3d6582').convertSRGBToLinear()}),null,[-R90,0,R90]);o.castShadow=false;return o}));s.add(this.dash);
 this.c=new T.PerspectiveCamera(26,1,.1,30);this.body={};this.prop=new T.Group();s.add(this.prop);this.yaw=0}
 corps(s){if(!this.body[s]){this.body[s]=new Corps(s);this.s.add(this.body[s].g)}for(const k in this.body)this.body[k].g.visible=k==s;return this.body[s]}
 load(id,s){const M=window.MOUV[id];if(this.key==id+s)return;this.key=id+s;this.M=M;this.B=this.corps(s);const b=this.B;if(b.mk!=id){b.mk=id;b.muscles(M.mu[0],M.mu[1],M.mu[2])}this.pc??=new Map();const old=this.pc.get(this.key);this.prop.clear();if(old){old.o.forEach(o=>this.prop.add(o));this.up=old.u;return}if(this.pc.size>3){const k=this.pc.keys().next().value;this.pc.get(k).o.forEach(o=>o.traverse(q=>q.geometry?.dispose()));this.pc.delete(k)}this.up=[];(typeof M.pr=='function'?M.pr(PROP,{box,cyl,mesh,grp,link,MA,T,v,R90,barre,halt},b):[]).forEach(([o,f])=>{this.prop.add(o);this.up.push(f)});this.pc.set(this.key,{o:[...this.prop.children],u:this.up})}
 draw(ph,w,h,yaw=0,dpr=1,nu=false,zo=1,mixe){this.fl.visible=this.ring.visible=!nu;const M=this.M,B=this.B,P=M.at(ph,B,this.tm||0);B.pose(P);if(mixe&&mixe.k<1){const f=B.b.map(b=>[b.position.clone(),b.quaternion.clone()]);B.pose(window.MOUV[mixe.id].at(mixe.ph,B));B.b.forEach((b,i)=>{b.position.lerp(f[i][0],mixe.k);b.quaternion.slerp(f[i][1],mixe.k)})}B.w.qp=qa(X,P.tp??P.t);this.up.forEach(f=>f(B.w,P.k,P));uni.uP.value=P.eff??P.k;uni.uV.value=M===window.MOUV.marche?1:0;
  this.dash.visible=!!M.mv&&!nu;if(M.mv)this.dash.children.forEach((o,i)=>{const z=((i*.62-ph*M.mv)%3.1+3.1)%3.1-1.55;o.position.set(i%2?.62:-.62,.004,z);o.scale.x=1;o.visible=Math.hypot(.62,Math.abs(z)+.25)<1.7});
  const a=((M.cam?.[0]??58)+yaw)*Math.PI/180,ty=M.cam?.[1]??.86,D=(M.cam?.[2]??4.9)*.9,el=(M.cam?.[3]??9)*Math.PI/180,tz=M.cam?.[4]??0,tx=M.cam?.[6]??0,asp=w/h,d=zo*D*Math.max(1,(M.cam?.[5]??.92)/asp);this.c.aspect=this.cadre||asp;this.c.updateProjectionMatrix();
  this.c.position.set(tx+Math.sin(a)*Math.cos(el)*d,ty+Math.sin(el)*d,tz+Math.cos(a)*Math.cos(el)*d);this.c.lookAt(tx,ty,tz);
  const L=(o,da,y,r)=>{o.position.set(Math.sin(a+da)*r,y,tz+Math.cos(a+da)*r)};L(this.k,-.65,3.6,3.1);this.k.target.position.set(0,.7,tz);L(this.rim,2.7,2.2,3);L(this.fil,1.0,1,3);
  if(this.pw!=w||this.ph!=h||this.pd!=dpr){this.r.setPixelRatio(dpr);this.r.setSize(w,h,false);this.pw=w;this.ph=h;this.pd=dpr}uni.uK.value.copy(this.k.position).sub(this.k.target.position).normalize().transformDirection(this.c.matrixWorldInverse.copy(this.c.matrixWorld).invert());this.avant?.(this);this.r.render(this.s,this.c);return P}
}
Scene.prototype.pret=()=>Promise.all(Object.values(TX).map(o=>o.p));
Scene.prototype.controle=function(id,s,n=12){this.load(id,s);const B=this.B,M=this.M,out={},P0=B.P0,m=new T.Matrix4(),im=new T.Matrix4(),q=v(),l=v();const inv=B.J.map(j=>new T.Matrix4().makeTranslation(-j.x,-j.y,-j.z));
 for(let f=0;f<n;f++){const P=M.at(f/n,B);B.pose(P);B.w.qp=qa(X,P.tp??P.t);this.up.forEach(g=>g(B.w,P.k,P));B.g.updateMatrixWorld(true);this.prop.updateMatrixWorld(true);const bm=B.b.map((b,i)=>new T.Matrix4().multiplyMatrices(b.matrixWorld,inv[i]).elements);const pos=new Float32Array(N0*3);
  for(let i=0;i<N0;i++){let x=0,y=0,z=0;for(let k=0;k<4;k++){const w=sw[i*4+k]/255;if(!w)continue;const e=bm[si[i*4+k]],a=P0[i*3],b=P0[i*3+1],c=P0[i*3+2];x+=w*(e[0]*a+e[4]*b+e[8]*c+e[12]);y+=w*(e[1]*a+e[5]*b+e[9]*c+e[13]);z+=w*(e[2]*a+e[6]*b+e[10]*c+e[14])}pos[i*3]=x;pos[i*3+1]=y;pos[i*3+2]=z;const bn=C.bones[si[i*4]];if(y<-.004){const k='sol|'+bn;if(!(out[k]?.[0]>-y))out[k]=[-y,f]}}
  let pi=0;this.prop.traverse(o=>{if(!o.isMesh||!o.visible)return;const id2=pi++,g=o.geometry,pa=g.parameters;if(!pa)return;im.copy(o.matrixWorld).invert();const sc=v().setFromMatrixScale(o.matrixWorld);g.computeBoundingSphere();const c=g.boundingSphere.center.clone().applyMatrix4(o.matrixWorld),R=g.boundingSphere.radius*Math.max(sc.x,sc.y,sc.z);
   for(let i=0;i<N0;i++){const X1=pos[i*3]-c.x,Y1=pos[i*3+1]-c.y,Z1=pos[i*3+2]-c.z;if(X1*X1+Y1*Y1+Z1*Z1>R*R)continue;l.set(pos[i*3],pos[i*3+1],pos[i*3+2]).applyMatrix4(im);let d=-1;if(g.type=='BoxGeometry')d=Math.min((pa.width/2-Math.abs(l.x))*sc.x,(pa.height/2-Math.abs(l.y))*sc.y,(pa.depth/2-Math.abs(l.z))*sc.z);else if(g.type=='CylinderGeometry')d=Math.min((pa.radiusTop-Math.hypot(l.x,l.z))*sc.x,(pa.height/2-Math.abs(l.y))*sc.y);else if(g.type=='SphereGeometry')d=pa.radius-l.length();if(d<.006)continue;const bn=C.bones[si[i*4]],k=g.type.slice(0,3)+id2+'|'+bn;if(!(out[k]?.[0]>d))out[k]=[d,f]}});
  /* bras et mains contre cuisses et buste */
  for(const S of'LR'){const w=B.w[S];for(const U of'LR'){const a=v().setFromMatrixPosition(B.b[bi['thigh'+U]].matrixWorld),b=B.w[U].kneeP;const ab=b.clone().sub(a),L2=ab.lengthSq();let mx=0;for(let i=0;i<N0;i++){const bn=C.bones[si[i*4]];if(bn[bn.length-1]!=S||!/farm|hand|f\d|thumb/.test(bn))continue;q.set(pos[i*3],pos[i*3+1],pos[i*3+2]);const t=Math.max(.05,Math.min(1,q.clone().sub(a).dot(ab)/L2)),d=(.078-.022*t)-q.distanceTo(a.clone().addScaledVector(ab,t));if(d>mx)mx=d}if(mx>.004){const k='cuisse'+U+'|bras'+S;if(!(out[k]?.[0]>mx))out[k]=[mx,f]}}}}
 return Object.entries(out).sort((a,b)=>b[1][0]-a[1][0]).map(([k,[d,f]])=>k+' '+(d*100).toFixed(1)+'cm@'+f)};
/* Point d'accroche d'un muscle à l'écran, du côté visible */
Scene.prototype.ancres=function(l){const B=this.B,c=this.c;this.am??={};const V=c.position;return l.map(m=>{const K=B.s+m;let q=this.am[K];if(!q){q=this.am[K]={L:[],R:[]};const id=mi[m],n=B.m.geometry.attributes.normal.array;for(let i=0;i<NU;i++)if(lab[mp[i]]==id)q[B.P0[mp[i]*3]>0?'L':'R'].push(i);for(const S of'LR'){const st=Math.max(1,Math.floor(q[S].length/14));q[S]=q[S].filter((_,i)=>i%st==0)}}
 let best=null;for(const S of'LR'){if(!q[S].length)continue;const p=v(),n=v(),t=v(),N=B.m.geometry.attributes.normal.array;let w=0;const pts=q[S].map(i=>{const b=B.b[SIr[i*4]],a=B.P0,j=mp[i]*3,o=v(a[j],a[j+1],a[j+2]).sub(B.J[SIr[i*4]]).applyQuaternion(b.quaternion).add(b.position),nn=v(N[i*3],N[i*3+1],N[i*3+2]).applyQuaternion(b.quaternion);return[o,Math.max(0,nn.dot(t.copy(V).sub(o).normalize()))]});for(const[o,f]of pts){p.addScaledVector(o,f*f+1e-5);w+=f*f+1e-5}p.multiplyScalar(1/w);const f=w/pts.length;if(!best||f>best.f)best={p,f}}
 if(!best||best.f<.10)return{m,vis:0};best.p.project(c);return{m,vis:1,x:(best.p.x+1)/2,y:(1-best.p.y)/2}})};
/* mise au point de la prise : enfoncement et couverture autour d'une barre */
Scene.prototype.prise=function(R=.0145){const B=this.B,w=B.w.L,ax=w.kn.clone().normalize(),out={pen:0,th:0};const bins=new Set(),tb=new Set(),u=w.palm.clone().addScaledVector(ax,-w.palm.dot(ax)).normalize(),z=v().crossVectors(ax,u);for(let i=0;i<N0;i++){const bn=C.bones[si[i*4]];if(!/^(hand|f\d|thumb).*L$/.test(bn))continue;const p=v(),a=v(B.P0[i*3],B.P0[i*3+1],B.P0[i*3+2]);for(let k=0;k<4;k++){const W=sw[i*4+k]/255;if(!W)continue;const b=B.b[si[i*4+k]];p.addScaledVector(a.clone().sub(B.J[si[i*4+k]]).applyQuaternion(b.quaternion).add(b.position),W)}p.sub(w.g);if(Math.abs(p.dot(ax))>.055)continue;const x=p.dot(u),y=p.dot(z),d=Math.hypot(x,y)-R,t=/^thumb/.test(bn);if(-d>(t?out.th:out.pen))out[t?'th':'pen']=-d;if(d<.010)(t?tb:bins).add(Math.floor((Math.atan2(y,x)+Math.PI)/(Math.PI/8)))}out.c=bins.size;out.tc=tb.size;return out};
window.Fit3D={surf:{N0,NT,NR,mp,idx,idr,SI,SW,SIr,SWr,UV,spread,lin},depth,pmat,mat3,MA,uni,tex,C,bi,GR,lab,NB,Scene,v,X,qa,T};
})();
