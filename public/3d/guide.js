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

let pret=null;
window.Scene3D={ouvrir:()=>pret??=(async()=>{
 const S=new Fit3D.Scene(false),cv=S.r.domElement;cv.style.cssText='width:100%;height:100%;display:block;background:#231c18';S.corps('h');Salle.ambiance(S);const room=Salle.salle([]);S.s.add(room);await Promise.race([Salle.logo,new Promise(r=>setTimeout(r,2500))]);
 S.s.fog=new T.Fog(new T.Color('#0b1f33').convertSRGBToLinear(),6,13);S.r.setClearColor('#0b1f33',1);S.fl.material.visible=false;S.s.children.forEach(l=>{if(l.isHemisphereLight)l.intensity=.06});
 S.k.intensity=2;S.k.shadow.mapSize.set(2048,2048);S.k.shadow.radius=3;Object.assign(S.k.shadow.camera,{left:-2.2,right:2.2,top:2.4,bottom:-1.6,near:.5,far:12});S.k.shadow.camera.updateProjectionMatrix();S.rim.intensity=1.5;S.fil.intensity=.25;
 const av0=S.s.children.length,ct=Salle.contacts(S),ombres=S.s.children.slice(av0);S.avant=()=>{ct();S.k.position.set(1.9,3.7,2.7);S.k.target.position.set(0,.7,0);S.rim.position.set(-2.3,2.6,-1.8);S.fil.position.set(-2.5,1.6,2.5)};
 /* tenue : couleurs du haut et du bas */const teinte=(u,c)=>u.value.set(c).convertSRGBToLinear(),habiller=e=>{const k=[e.haut,e.bas,...e.objets].join();if(k==mis)return;mis=k;room.mettre(e.objets);teinte(Fit3D.uni.cB,e.haut);teinte(Fit3D.uni.cH,e.bas)};let mis='';
 let etat=null,id0=0,av=0,lent=0,nb=0,dpr=Math.min(2,devicePixelRatio||1),fond=1;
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
 const image=t=>{id0=requestAnimationFrame(image);if(document.hidden||t-av<30)return;const dt=(t-av)/1000;av=t;const p=cv.parentElement,e=etat?.();if(!p||!e)return;const w=p.clientWidth,h=p.clientHeight;if(!w||h<40)return;
  const c=choisir(e);habiller(e);S.corps(e.perso);S.load(c.id,e.perso);const M=MOUV[c.id],sol=M.sol?ea(c.u):0,B=S.B,tm=t/1000;S.tm=tm;B.rep=c.rep||0;
  S.M={...M,sol:M.sol&&c.u>.3,at:(ph,b,m)=>(M.sol||M.repos)&&c.u<1?enPlace(b,c.id,c.u,m):M.at(ph,b,m),cam:M.vue||li([34,.86,4.55,5,0,.78],[50,.20,4.2,15,0,1.06],sol)};
  Fit3D.uni.uZ.value=ea(c.force);S.draw(c.ph,w,h,0,dpr,true,1);
  const f=c.f??1;if(f!=fond){fond=f;cv.style.opacity=f}
  if(dt<.5&&++nb>20){lent=lent*.93+dt*.07;if(nb%45==0&&lent>.045&&dpr>1.05){dpr=Math.max(1,dpr*.82);lent=.03}}};
 /* Ma salle : le personnage debout au milieu de ses objets. L'enseigne y est deux fois plus grande, au-dessus de la tête. */
 const enseigne=(k,y)=>{const o=S.s.getObjectByName('enseigne');o.scale.set(k,k,1);o.position.y=y},AZ=9;
 const enSalle=(e,a)=>{S.corps(e.perso);habiller(e);S.load('sqc',e.perso);S.M={...MOUV.sqc,at:(ph,b)=>debout(b,.4),cam:[a,1.27,7.7,5,-.35,0,.17]};S.tm=0;Fit3D.uni.uZ.value=0;S.c.fov=36;enseigne(2,2.12);if(fond!=1){fond=1;cv.style.opacity=1}};
 const sortir=()=>{enseigne(1,1.77);S.c.fov=26;S.cadre=0;S.c.clearViewOffset();cv.style.background='#231c18'};
 const photo=async(e,w,h)=>{cancelAnimationFrame(id0);/* le personnage demande ses images en arrivant : on les attend, sinon il sort tout noir */S.corps(e.perso);await S.pret();enSalle(e,e.az??AZ);Salle.photo=true;const seul=e.sans?S.s.children.filter(o=>o==S.B.g):[],voir=v=>{seul.forEach(o=>o.visible=v);if(e.sans)ombres.forEach(o=>o.visible=v)};voir(false);S.draw(0,w,h,0,1,true,1);S.draw(0,w,h,0,1,true,1);voir(true);const im=cv.toDataURL('image/jpeg',.88);sortir();Salle.photo=false;vue?.();return im};
 /* La salle se tourne au doigt, entre deux butées : au-delà on verrait derrière les murs. Rien n'est calculé tant qu'on ne bouge pas. */
 const MIN=-18,MAX=65,calme=matchMedia('(prefers-reduced-motion: reduce)');let vue=null;
 const tourner=(hote,lire,surTour)=>{let az=AZ,v=0,doigt=null,rq=0,avant=0,lente=0,qual=dpr,fini=false,perdu=false;cancelAnimationFrame(id0);etat=null;
  /* passé la butée, ça résiste puis revient */
  const vu=()=>az<MIN?MIN-6*(1-Math.exp((az-MIN)/12)):az>MAX?MAX+6*(1-Math.exp((MAX-az)/12)):az;
  const peindre=net=>{const w=hote.clientWidth,h=hote.clientHeight;if(fini||perdu||w<40||h<40)return;const[px,py]=hote.cadrage?.()??[.45,.2],k=Math.max(w/1100,h/900),W=1100*k,H=900*k;
   enSalle(lire(),vu());cv.style.background='none';S.cadre=11/9;S.c.setViewOffset(W,H,(W-w)*px,(H-h)*py,w,h);Salle.photo=net;S.draw(0,w,h,0,net?dpr:qual,true,1);Salle.photo=false};
  const pas=t=>{rq=0;const dt=Math.min(.05,(t-avant)/1000);const reel=(t-avant)/1000;avant=t;if(reel<.3){lente=lente*.85+reel*.15;if(lente>.042&&qual>1){qual=Math.max(1,qual*.8);lente=.02}}
   if(!doigt){const but=az<MIN?MIN:az>MAX?MAX:null;if(but!=null){az+=(but-az)*(1-Math.exp(-dt*11));v=0;if(Math.abs(but-az)<.05)az=but}else{az+=v*dt;v*=Math.exp(-dt*3.6);if(Math.abs(v)<1.5)v=0}}
   const bouge=doigt||v||az<MIN||az>MAX;peindre(!bouge);if(bouge&&!doigt)lancer()};
  const lancer=()=>{if(!rq&&!fini)rq=requestAnimationFrame(pas)};
  const bas=e=>{if(doigt||e.button)return;doigt={id:e.pointerId,x:e.clientX,t:e.timeStamp,x0:e.clientX,pris:false};v=0},
   va=e=>{if(!doigt||e.pointerId!=doigt.id)return;if(!doigt.pris){if(Math.abs(e.clientX-doigt.x0)<6)return;doigt.pris=true;doigt.x=e.clientX;doigt.t=e.timeStamp;try{hote.setPointerCapture(e.pointerId)}catch{}surTour?.();return}
    const d=(doigt.x-e.clientX)*96/Math.max(300,hote.clientWidth),dt=Math.max(1,e.timeStamp-doigt.t)/1000;az=Math.max(MIN-60,Math.min(MAX+60,az+d));v=v*.6+Math.max(-220,Math.min(220,d/dt))*.4;doigt.x=e.clientX;doigt.t=e.timeStamp;lancer()},
   haut=e=>{/* au doigt, prendre la main au canevas envoie déjà cet événement depuis lui : ce n'est pas la fin du geste */if(!doigt||e.pointerId!=doigt.id||(e.type=='lostpointercapture'&&e.target!=hote))return;const pris=doigt.pris;if(calme.matches||e.type!='pointerup'||e.timeStamp-doigt.t>90)v=0;doigt=null;if(pris)lancer()},
   touche=e=>{const d={ArrowLeft:-10,ArrowRight:10}[e.key];if(!d)return;e.preventDefault();v=0;az=Math.max(MIN,Math.min(MAX,az+d));surTour?.();lancer()},
   /* le téléphone peut reprendre la 3D quand l'app passe derrière : l'image fixe revient en attendant */perte=e=>{e.preventDefault();perdu=true;hote.dataset.perdu='1'},retour=()=>{perdu=false;S.r.setClearColor('#0b1f33',1);peindre(true);delete hote.dataset.perdu},revoir=()=>{if(!document.hidden)peindre(true)};
  const ev=[[hote,'pointerdown',bas],[hote,'pointermove',va],[hote,'pointerup',haut],[hote,'pointercancel',haut],[hote,'lostpointercapture',haut],[hote,'keydown',touche],[cv,'webglcontextlost',perte],[cv,'webglcontextrestored',retour],[document,'visibilitychange',revoir]];ev.forEach(([o,n,f])=>o.addEventListener(n,f));
  const ro=new ResizeObserver(()=>peindre(true));vue=()=>peindre(true);hote.append(cv);cv.style.opacity=fond=1;peindre(true);ro.observe(hote);
  return{rafraichir:()=>peindre(true),angle:()=>vu(),arreter(){if(fini)return;fini=true;vue=null;cancelAnimationFrame(rq);ro.disconnect();ev.forEach(([o,n,f])=>o.removeEventListener(n,f));delete hote.dataset.perdu;sortir();cv.remove()}}};
 return{canvas:cv,photo,tourner,textures:()=>S.pret(),
  /** f rend l'état de la séance à chaque image */
  montrer(f){etat=f;S.corps(f().perso);cancelAnimationFrame(id0);id0=requestAnimationFrame(image)},
  arreter(){etat=null;cancelAnimationFrame(id0);cv.remove()},
 }})()};
window.Scene3D.enPlace=enPlace;
})();
