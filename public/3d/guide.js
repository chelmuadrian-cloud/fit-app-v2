/* Fait suivre la séance au personnage : il se place, travaille au rythme des bips, se relève, montre l'exercice suivant. */
(()=>{
const T=THREE,{qa}=Fit3D,DEG=Math.PI/180,TR=2.8,DEMO=3.2;
const li=(a,b,k)=>typeof a=='number'?a+(b-a)*k:a.map((x,i)=>x+(b[i]-x)*k),cl=x=>Math.max(0,Math.min(1,x)),ea=x=>{x=cl(x);return x*x*x*(x*(6*x-15)+10)};
/* Une pose dont les mains et les pieds sont donnés par leur place dans la salle : on peut alors passer de l'une à l'autre sans étirer un membre. */
const pente=q=>{const y=new T.Vector3(0,1,0).applyQuaternion(q);return Math.atan2(y.z,y.y)/DEG};
const fixe=(B,P)=>{B.pose(P);const w=B.w;return{hip:[...P.hip],hx:P.hx||0,t:P.t,tp:P.tp??P.t,arc:P.arc||0,hd:P.hd||0,br:P.br||0,nuque:P.nuque,
 hand:P.hand.map((h,i)=>{const m=w[i?'R':'L'].hand;return{abs:[Math.abs(m.x),m.y,m.z],pole:h.pole,pal:h.pal||[-1,0,0],curl:h.curl??1,flat:h.flat||0,fk:h.flat?1:0,cl:w[i?'R':'L'].cl,kn:h.kn,kf:h.kn?1:0,shr:h.shr??1}}),
 foot:P.foot.map((f,i)=>{const o=w[i?'R':'L'],m=o.foot;return{x:Math.abs(m.x),y:m.y,z:m.z,p:f.free?pente(o.qF):f.p||0,yaw:f.free?0:f.yaw??8,out:f.out??.25,ky:f.ky??0,tb:f.free?0:1,base:f.free?-9:f.base||0}})}};
const main=(a,b,k)=>({abs:li(a.abs,b.abs,k),pole:li(a.pole,b.pole,k),pal:li(a.pal,b.pal,k),curl:li(a.curl,b.curl,k),flat:b.flat||a.flat,fk:li(a.fk??(a.flat?1:0),b.fk??(b.flat?1:0),k),cl:a.cl==null||b.cl==null?undefined:li(a.cl,b.cl,k),kn:b.kn||a.kn,kf:li(a.kf||0,b.kf||0,k),shr:li(a.shr??1,b.shr??1,k)});
const pied=(a,b,k,h=0)=>({x:li(a.x,b.x,k),y:li(a.y,b.y,k)+h*Math.sin(Math.PI*k),z:li(a.z,b.z,k),p:li(a.p,b.p,k),yaw:li(a.yaw,b.yaw,k),out:li(a.out,b.out,k),ky:li(a.ky||0,b.ky||0,k),tb:li(a.tb??1,b.tb??1,k),base:Math.min(a.base||0,b.base||0)});
const tronc=(a,b,k)=>({hip:li(a.hip,b.hip,k),hx:li(a.hx,b.hx,k),t:li(a.t,b.t,k),tp:li(a.tp,b.tp,k),arc:li(a.arc,b.arc,k),hd:li(a.hd,b.hd,k),br:li(a.br,b.br,k),k:0,eff:.2});
const debout=(B,tm)=>MOUV.sqc.at(0,B,tm);
/* u : 0 debout, 1 en position au sol. Il s'accroupit, pose les mains, puis recule un pied après l'autre. */
function auSol(B,id,u,tm){if(u<=0)return debout(B,tm);const M=MOUV[id];if(u>=1)return M.at(0,B,tm);
 const F=fixe(B,M.at(0,B,tm)),A=fixe(B,debout(B,tm)),s=(B.Lt+B.Lk)/.8;
 const C={...A,hip:[.44*s,-.13*s],hx:0,t:80,tp:74,arc:14,hd:-26,br:.6,hand:F.hand.map(h=>({abs:[h.abs[0],.074,h.abs[2]-(M.coudes?.10:0)],pole:[.6,.3,-1],pal:[0,-1,0],curl:.05,flat:1})),foot:A.foot.map(f=>({...f,x:.12*s,y:0,z:-.03,p:34,yaw:6,out:.35}))};
 if(u<.44){const k=ea(u/.44);return{...tronc(A,C,k),hand:A.hand.map((h,i)=>main(h,C.hand[i],k)),foot:A.foot.map((f,i)=>pied(f,C.foot[i],k))}}
 const v=(u-.44)/.56,k=ea(v),g=ea(v/.52),d=ea((v-.40)/.52);
 return{...tronc(C,F,ea(v*1.02)),hx:.018*Math.sin(Math.PI*cl(v/.52))-.018*Math.sin(Math.PI*cl((v-.40)/.52)),hand:C.hand.map((h,i)=>main(h,F.hand[i],k)),foot:[pied(C.foot[0],F.foot[0],g,.07),pied(C.foot[1],F.foot[1],d,.07)]}}

/* Mouvements avec matériel : u va de la posture de repos (0) à la position de départ (1), en passant par les étapes de prise(). */
function enPlace(B,id,u,tm){const M=MOUV[id];if(M.sol)return auSol(B,id,u,tm);if(u<=0)return M.repos(B,tm);if(u>=1)return M.at(0,B,tm);
 const L=(B.cles??={})[id]??=M.prise(B).map(([q,P,g,d])=>({q,P:fixe(B,P),b:P.barre,g,d}));let i=1;while(L[i].q<u)i++;
 const a=L[i-1],b=L[i],x=(u-a.q)/(b.q-a.q),k=ea(x),pas=(f,j)=>{const c=j?b.d:b.g;return c?pied(f,b.P.foot[j],ea((x-c[0])/(c[1]-c[0])),.045):pied(f,b.P.foot[j],k)};
 return{...tronc(a.P,b.P,k),hand:a.P.hand.map((h,j)=>main(h,b.P.hand[j],k)),foot:a.P.foot.map(pas),barre:a.b&&b.b&&li(a.b,b.b,k),nuque:b.P.nuque}}

let pret=null;const calme=matchMedia('(prefers-reduced-motion: reduce)').matches;
window.Scene3D={ouvrir:(leger=false)=>pret??=(async()=>{
 const S=new Fit3D.Scene(),cv=S.r.domElement;cv.style.cssText='width:100%;height:100%;display:block;background:#231c18';S.corps('h');Salle.ambiance(S);const room=Salle.salle([]);S.s.add(room);
 S.s.fog=new T.Fog(new T.Color('#0b1f33').convertSRGBToLinear(),6,13);S.r.setClearColor('#0b1f33',1);S.fl.material.visible=false;S.s.children.forEach(l=>{if(l.isHemisphereLight)l.intensity=.06});
 const ombre=leger?512:2048;
 S.k.intensity=2;S.k.shadow.mapSize.set(ombre,ombre);S.k.shadow.radius=3;Object.assign(S.k.shadow.camera,{left:-2.2,right:2.2,top:2.4,bottom:-1.6,near:.5,far:12});S.k.shadow.camera.updateProjectionMatrix();S.rim.intensity=1.5;S.fil.intensity=.25;
 const av0=S.s.children.length,ct=Salle.contacts(S),ombres=S.s.children.slice(av0);S.avant=()=>{ct();S.k.position.set(1.9,3.7,2.7);S.k.target.position.set(0,.7,0);S.rim.position.set(-2.3,2.6,-1.8);S.fil.position.set(-2.5,1.6,2.5)};
 /* la personne : teint, cheveux et couleurs ; pendant l'exercice, une tenue près du corps laisse voir les muscles */const VE=Fit3D.vestiaire,li2=Fit3D.tenue.lin,habiller=e=>{const l=e.look,k=JSON.stringify(l);if(k==mis||!l)return;mis=k;S.corps(l.perso);const B=S.B=S.corps(l.perso),u=Fit3D.uni;u.uNu.value=0;u.uT.value=1;u.cP.value.copy(li2(VE.PEAU[l.peau]??VE.PEAU[3]));u.cB.value.copy(li2(VE.TISSUS[l.chaut]||VE.TISSUS.noir)).multiplyScalar(.85);u.cH.value.copy(li2(VE.TISSUS[l.cbas]||VE.TISSUS.noir)).multiplyScalar(.85);
  const te=li2(VE.CHEVEUX[l.teinte]||VE.CHEVEUX.chatain);B.px.sourcils.material.color.copy(te).multiplyScalar(.75);VE.coiffure(B,l.cheveux).then(c=>{if(mis!=k)return;if(B.chev&&B.chev!=c)B.g.remove(B.chev);B.chev=c;c.material.color.copy(te).multiplyScalar(2.4);B.g.add(c);B.px.cheveux.visible=false}).catch(()=>{/* sans réseau : la coiffure livrée */B.px.cheveux.material.color.copy(te).multiplyScalar(2)})};room.mettre(['lumieres','rack']);let mis='';
 let etat=null,id0=0,av=null,fond=1,regler,repli;
 /* que montrer maintenant ? { id, u: place au sol, ph, force: couleur des muscles } */
 const lib=(id,t)=>MOUV[id].libre?(Math.max(0,t)*1000/MOUV[id].dur)%1:null;
 const choisir=e=>{const sol=x=>!!(MOUV[x].sol||MOUV[x].repos);
  if(e.phase=='serie')return{id:e.id,u:1,rep:Math.floor(Math.max(0,e.t/e.tempo)),ph:e.id=='gain4'?(e.t/4.2)%1:lib(e.id,e.t)??Math.max(0,e.t/e.tempo)%1,force:cl(e.t/.5)};
  if(e.phase=='prep')return{id:e.id,u:cl(1-(e.reste-.8)/TR),ph:0,force:cl(1-e.reste)};
  /* repos : e.t écoulé, e.reste avant la suite */
  const meme=!e.suivant||e.suivant==e.id,leve=1-e.t/TR,sw=sol(e.id)?TR+.4:1.2;
  if(meme)return{id:e.id,u:Math.max(cl(leve),e.suivant?cl(1-(e.reste-.8)/TR):0),ph:0,force:e.suivant?Math.max(cl(1-e.t),cl(1-e.reste)):cl(1-e.t)};
  if(e.t<sw&&e.reste>TR)return{id:e.id,u:cl(leve),ph:0,force:cl(1-e.t),f:cl((sw-e.t)/.25)};
  const n=e.suivant,a=e.t-sw,dispo=e.t+e.reste-sw-(sol(n)?TR+.6:.8)-1.6,fois=Math.max(0,Math.min(8,Math.floor(dispo/DEMO))),D=n=='gain4'?0:fois*DEMO,dem=D>0&&e.reste<=1.6+D&&e.reste>1.6;
  return{id:n,u:sol(n)?Math.max(cl((a-.5)/TR),cl(1-(e.reste-.8)/TR)):1,ph:dem?lib(n,D-(e.reste-1.6))??1-((e.reste-1.6)/DEMO)%1:0,force:dem?1:cl(1-e.reste),f:cl(a/.25)}};
 const dessiner=t=>{
  if(av!==null&&t-av<(leger?40:30))return;
  const p=cv.parentElement,e=etat?.();if(!p||!e)return;const w=p.clientWidth,h=p.clientHeight;if(!w||h<40){av=null;return}
  const ms=av===null?0:t-av,dt=ms/1000,dpr=regler(ms);av=t;
  if(!dpr){repli();return}
  const c=choisir(e);habiller(e);S.corps(e.perso);S.load(c.id,e.perso);const M=MOUV[c.id],sol=M.sol?ea(c.u):0,B=S.B,tm=t/1000;S.tm=tm;B.rep=c.rep||0;
  S.M={...M,sol:M.sol&&c.u>.3,at:(ph,b,m)=>(M.sol||M.repos)&&c.u<1?enPlace(b,c.id,c.u,m):M.at(ph,b,m),cam:M.vue||li([34,.86,4.55,5,0,.78],[50,.20,4.2,15,0,1.06],sol)};
  /* couleurs des muscles : elles s'effacent ou reviennent en douceur */const uc=Fit3D.uni.uCo,vc=e.couleurs===false?0:1;uc.value=calme||Math.abs(vc-uc.value)<.01?vc:uc.value+(vc-uc.value)*Math.min(1,dt*7);
  Fit3D.uni.uZ.value=ea(c.force);S.draw(c.ph,w,h,0,dpr,true,1);
  const f=c.f??1;if(f!=fond){fond=f;cv.style.opacity=f}
 };
 const image=t=>{
  if(!etat||document.hidden)return;
  try{dessiner(t)}catch{repli();return}
  if(etat)id0=requestAnimationFrame(image);
 };
 const visibilite=()=>{
  cancelAnimationFrame(id0);av=null;
  if(etat&&!document.hidden)id0=requestAnimationFrame(image);
 };
 return{canvas:cv,textures:()=>S.pret(),
  /** f rend l'état de la séance à chaque image */
  montrer(f,densite=()=>Math.min(2,devicePixelRatio||1),secours=()=>{}){
   etat=f;regler=densite;repli=secours;
   Fit3D.uni.uCo.value=f().couleurs===false?0:1;S.corps(f().perso);
   document.addEventListener('visibilitychange',visibilite);visibilite();
  },
  arreter(){etat=null;regler=repli=null;document.removeEventListener('visibilitychange',visibilite);cancelAnimationFrame(id0);cv.remove()},
 }})()};
window.Scene3D.enPlace=enPlace;
})();
