import { PREFIXE } from '../identite.ts'

/** Lourd, et pas utile à tout le monde : gardé seulement une fois demandé. */
export const A_LA_DEMANDE = /\/(?:3d\/cheveux|carte)\//

const adresses = (base: string, fichiers: string[]) => fichiers.filter((f) => f !== 'index.html').map((f) => base + f)

/**
 * Le programme qui garde l'app sur le téléphone. Il n'agit que sous son propre chemin, et n'efface que ses propres caches.
 * La 3D (lourde) a son propre cache : une mise à jour de l'app ne la retélécharge que si elle a changé.
 * « verifier », envoyé à chaque ouverture, remet ce qui manque : une autre app du domaine peut avoir vidé nos caches.
 */
export function ecrireServiceWorker(base: string, version: string, fichiers: string[], trois: { version: string; fichiers: string[]; contenus?: Record<string, string> }): string {
  return `const BASE=${JSON.stringify(base)},PREFIXE=${JSON.stringify(PREFIXE)},CACHE=${JSON.stringify(PREFIXE + version)},CACHE3D=${JSON.stringify(`${PREFIXE}3d-${trois.version}`)};
const DEMANDE=${A_LA_DEMANDE};
const FICHIERS=${JSON.stringify([base, ...adresses(base, fichiers)])},TROISD=${JSON.stringify(adresses(base, trois.fichiers))};
const CONTENUS=${JSON.stringify(trois.contenus ?? {})},RESSOURCES3D=new Set(TROISD);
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
async function garder(nom,liste){
  const c=await caches.open(nom);
  const manque=(await Promise.all(liste.map(async u=>(await c.match(u))?null:u))).filter(Boolean);
  if(!manque.length)return;
  const autre=nom===CACHE3D&&(await caches.keys()).find(k=>k!==nom&&k.startsWith(PREFIXE+'3d-'));
  const ancien=autre&&await caches.open(autre), reseau=[];
  for(const u of manque)if(!await reprendre(ancien,c,u))reseau.push(new Request(u,{cache:'reload'}));
  if(reseau.length)await c.addAll(reseau);
}
const toutGarder=()=>garder(CACHE,FICHIERS).then(()=>garder(CACHE3D,TROISD));
self.addEventListener('install',e=>e.waitUntil(toutGarder()));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(n=>Promise.all(n.filter(k=>k.startsWith(PREFIXE)&&k!==CACHE&&k!==CACHE3D&&k!==PREFIXE+'portraits').map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('message',e=>{
  if(e.data==='installer')e.waitUntil(self.skipWaiting());
  if(e.data==='verifier')e.waitUntil(toutGarder().catch(()=>{}));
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
    if(aGarder&&r.ok)await cache.put(cle,r.clone()).catch(()=>{});
    return r;
  })());
});
`
}
