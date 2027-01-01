import { NOM_BASE, PREFIXE } from '../identite.ts'

/** Lourd, et pas utile à tout le monde : gardé seulement une fois demandé. */
export const A_LA_DEMANDE = /\/(?:3d\/cheveux|carte)\//

const adresses = (base: string, fichiers: string[]) => fichiers.filter((f) => f !== 'index.html').map((f) => base + f)

/**
 * Le programme qui garde l'app sur le téléphone. Il n'agit que sous son propre chemin, et n'efface que ses propres caches.
 * La 3D (lourde) a son propre cache : une mise à jour de l'app ne la retélécharge que si elle a changé.
 * « verifier », envoyé à chaque ouverture, remet ce qui manque : une autre app du domaine peut avoir vidé nos caches.
 */
export function ecrireServiceWorker(base: string, version: string, fichiers: string[], trois: { version: string; fichiers: string[]; contenus?: Record<string, string> }): string {
  const carte = (f: string) => /^3d\/(ville|machines|avion)\.webp$/.test(f)
  return `const BASE=${JSON.stringify(base)},PREFIXE=${JSON.stringify(PREFIXE)},CACHE=${JSON.stringify(PREFIXE + version)},CACHE3D=${JSON.stringify(`${PREFIXE}3d-${trois.version}`)};
const DEMANDE=${A_LA_DEMANDE};
const FICHIERS=${JSON.stringify([base, ...adresses(base, fichiers)])},TROISD=${JSON.stringify(adresses(base, trois.fichiers.filter((f) => !carte(f))))};
const CARTE=${JSON.stringify(adresses(base, trois.fichiers.filter(carte)))};
const CONTENUS=${JSON.stringify(trois.contenus ?? {})},RESSOURCES3D=new Set([...TROISD,...CARTE]);
// À la mise à jour, recopier une ressource 3D seulement si son contenu correspond
// à celui de la nouvelle version. L'ancien cache reste intact jusqu'à l'activation.
async function reprendre(ancien,c,u){
  const attendu=CONTENUS[u.slice(BASE.length)];
  if(!ancien||!attendu)return false;
  try{
    const r=await ancien.match(u);
    if(!r||!r.ok)return false;
    const hash=await crypto.subtle.digest('SHA-256',await r.clone().arrayBuffer());
    if(Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('')!==attendu)return false;
    await c.put(u,r);
    return true;
  }catch{return false}
}
async function manquants(nom,liste){
  const c=await caches.open(nom);
  return (await Promise.all(liste.map(async u=>{
    const r=await c.match(u);
    return r&&r.ok!==false?null:u;
  }))).filter(Boolean);
}
async function garder(nom,liste){
  const manque=await manquants(nom,liste);
  if(!manque.length)return;
  const c=await caches.open(nom);
  await c.addAll(manque.map(u=>new Request(u,{cache:'reload'})));
}
// La première installation réussit même si le lot 3D est inaccessible.
self.addEventListener('install',e=>e.waitUntil(garder(CACHE,FICHIERS)));
async function activer(){
  const noms=await caches.keys();
  const autre=noms.find(k=>k!==CACHE3D&&k.startsWith(PREFIXE+'3d-'));
  if(autre){
    const ancien=await caches.open(autre), c=await caches.open(CACHE3D);
    for(const u of await manquants(CACHE3D,[...RESSOURCES3D]))await reprendre(ancien,c,u);
  }
  await Promise.all(noms.filter(k=>k.startsWith(PREFIXE)&&k!==CACHE&&k!==CACHE3D&&k!==PREFIXE+'portraits').map(k=>caches.delete(k)));
  await self.clients.claim();
}
self.addEventListener('activate',e=>e.waitUntil(activer()));
async function informer(source,chargement){
  if(!source)return;
  const present=async(nom,liste)=>!(await manquants(nom,liste)).length;
  const [coeur,trois,carte]=await Promise.all([present(CACHE,FICHIERS),present(CACHE3D,TROISD),present(CACHE3D,CARTE)]);
  source.postMessage({type:'etat-hors-ligne',coeur,trois,carte,chargement});
}
let enCours;
async function verifier(source){
  await informer(source,true).catch(()=>{});
  // Une coupure sur la salle ne doit pas faire échouer la carte, ni l'inverse.
  if(!enCours)enCours=Promise.allSettled([
    garder(CACHE,FICHIERS),garder(CACHE3D,CARTE),garder(CACHE3D,TROISD)
  ]).finally(()=>{enCours=null});
  await enCours;
  await informer(source,false).catch(()=>source?.postMessage({type:'etat-hors-ligne',coeur:false,trois:false,carte:false,chargement:false}));
}
// Les anciennes fenêtres ne connaissent pas la demande de synchronisation.
// Vérifier leur séance en lecture seule sans créer ni faire évoluer la base.
function ancienneFenetre(){
  return new Promise(resolve=>{
    const r=self.indexedDB.open(${JSON.stringify(NOM_BASE)});
    r.onupgradeneeded=()=>r.transaction.abort();
    r.onerror=r.onblocked=()=>resolve('erreur');
    r.onsuccess=()=>{
      const db=r.result;
      try{
        const lecture=db.transaction('reglages','readonly').objectStore('reglages').get('encours');
        lecture.onsuccess=()=>resolve(lecture.result==null?'ok':'seance');
        lecture.onerror=()=>resolve('erreur');
      }catch{resolve('erreur')}
      finally{db.close()}
    };
  });
}
function interroger(client){
  return new Promise(resolve=>{
    const canal=new MessageChannel();
    const finir=x=>{clearTimeout(delai);canal.port1.close();resolve(x)};
    const delai=setTimeout(()=>finir('fenetres'),3500);
    canal.port1.onmessage=e=>finir(e.data==='ok'||e.data==='seance'?e.data:'erreur');
    try{client.postMessage('avant-installation',[canal.port2])}
    catch{finir('fenetres')}
  });
}
async function installer(source,ancien){
  const clients=await self.clients.matchAll({type:'window',includeUncontrolled:true});
  const autres=clients.filter(c=>c.id!==source?.id&&c.url.startsWith(self.registration.scope));
  const etats=await Promise.all(autres.map(interroger));
  if(ancien)etats.push(await ancienneFenetre());
  const refus=etats.find(x=>x!=='ok');
  if(refus)source?.postMessage({type:'installation-differee',raison:refus});
  else await self.skipWaiting();
}
self.addEventListener('message',e=>{
  if(e.data==='installer'||e.data==='installer-verifie')e.waitUntil(installer(e.source,e.data==='installer'));
  if(e.data==='verifier')e.waitUntil(verifier(e.source));
  if(e.data==='etat')e.waitUntil(informer(e.source,false).catch(()=>{}));
});
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET'||u.origin!==location.origin||!u.pathname.startsWith(BASE))return;
  const cle=e.request.mode==='navigate'?BASE:u.pathname;
  // Le manifeste indique déjà où lire chaque fichier, même au premier affichage.
  const aGarder=DEMANDE.test(cle);
  e.respondWith((async()=>{
    const cache=await caches.open(aGarder||RESSOURCES3D.has(cle)?CACHE3D:CACHE);
    const gardee=await cache.match(cle);
    if(gardee)return gardee;
    const r=await fetch(e.request);
    if((aGarder||RESSOURCES3D.has(cle))&&r.ok)await cache.put(cle,r.clone()).catch(()=>{});
    return r;
  })());
});
`
}
