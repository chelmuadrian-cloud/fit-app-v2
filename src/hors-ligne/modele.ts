import { PREFIXE } from '../identite.ts'

/** Lourd, et pas utile à tout le monde : gardé seulement une fois demandé. */
export const A_LA_DEMANDE = /\/(?:3d\/cheveux|carte)\//

const adresses = (base: string, fichiers: string[]) => fichiers.filter((f) => f !== 'index.html').map((f) => base + f)

/**
 * Le programme qui garde l'app sur le téléphone. Il n'agit que sous son propre chemin, et n'efface que ses propres caches.
 * La 3D (lourde) a son propre cache : une mise à jour de l'app ne la retélécharge que si elle a changé.
 * « verifier », envoyé à chaque ouverture, remet ce qui manque : une autre app du domaine peut avoir vidé nos caches.
 */
export function ecrireServiceWorker(base: string, version: string, fichiers: string[], trois: { version: string; fichiers: string[] }): string {
  return `const BASE=${JSON.stringify(base)},PREFIXE=${JSON.stringify(PREFIXE)},CACHE=${JSON.stringify(PREFIXE + version)},CACHE3D=${JSON.stringify(`${PREFIXE}3d-${trois.version}`)};
const DEMANDE=${A_LA_DEMANDE};
const FICHIERS=${JSON.stringify([base, ...adresses(base, fichiers)])},TROISD=${JSON.stringify(adresses(base, trois.fichiers))};
const garder=async(nom,liste)=>{const c=await caches.open(nom),manque=[];for(const u of liste)if(!await c.match(u))manque.push(new Request(u,{cache:'reload'}));if(manque.length)await c.addAll(manque)};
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
  e.respondWith(caches.open(CACHE).then(c=>c.match(cle)).then(r=>r||caches.open(CACHE3D).then(c=>c.match(cle))).then(r=>r||(DEMANDE.test(u.pathname)?fetch(e.request).then(async n=>{if(n.ok){const c=n.clone();await caches.open(CACHE3D).then(k=>k.put(cle,c)).catch(()=>{})}return n}):fetch(e.request))));
});
`
}
