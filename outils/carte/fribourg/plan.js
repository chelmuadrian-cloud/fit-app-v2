/* Rendu hors ligne uniquement. Les trois vues fixes reprennent la projection de
   src/amis/carte.ts (3 500 × 4 090 points). Aucune machine mobile sur le sol. */
async function fribourg() {
  const surface = (w, h) => {
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    const ctx = c.getContext('2d')
    ctx.imageSmoothingQuality = 'high'
    return ctx
  }
  const plan = surface(3500, 4090)
  const charger = async nom => {
    const img = new Image()
    img.src = '/outils/carte/fribourg/' + nom + '.webp'
    await img.decode()
    return img
  }
  // Les bordures suivent des zones sans repère mobile, le long des bosquets et
  // des plantations. Le recouvrement est calculé une fois, avant le découpage.
  async function couche(nom, x, y, l, h, marge, contour) {
    const fond = surface(l, h), masque = surface(l, h)
    fond.drawImage(await charger(nom), 0, 0, l, h)
    masque.filter = 'blur(' + marge + 'px)'
    masque.beginPath()
    for (const [a, b] of contour) masque.lineTo(a, b)
    masque.closePath()
    masque.fill()
    fond.globalCompositeOperation = 'destination-in'
    fond.drawImage(masque.canvas, 0, 0)
    plan.drawImage(fond.canvas, x, y)
  }
  plan.drawImage(await charger('ville'), 0, 0, 3500, 1900)
  await couche('sports', 0, 1400, 3500, 2690, 12, [
    [-100,390],[400,430],[650,365],[900,240],[1250,65],[1490,38],
    [1620,48],[1950,195],[2300,360],[2590,425],[3100,452],[3610,460],
    [3610,2800],[-110,2800],
  ])
  await couche('terrasse', 735, 1440, 1680, 1060, 5, [
    [22,470],[680,95],[802,64],[984,131],[1380,331],[1510,400],
    [1582,544],[1660,568],[1650,655],[1070,1020],[922,1034],
    [872,1050],[490,833],[26,576],
  ])
  // Même composition à toutes les échelles. La terrasse a presque un pixel
  // par point. Hors du plateau, la source n'en fournit qu'un pour deux.
  const webp = (x, y, l, h, w, hauteur, qualite) => {
    const sortie = surface(w, hauteur)
    sortie.drawImage(plan.canvas, x, y, l, h, 0, 0, w, hauteur)
    const url = sortie.canvas.toDataURL('image/webp', qualite)
    if (!url.startsWith('data:image/webp;')) throw new Error('Encodage WebP indisponible')
    return url.split(',')[1]
  }
  const images = { '3d/ville': webp(0, 0, 3500, 4090, 1200, 1402, 0.64) }
  for (let j = 0; j < 5; j++) for (let i = 0; i < 4; i++) {
    const net = (i === 1 || i === 2) && (j === 1 || j === 2)
    images['carte/fr-' + i + '-' + j] = webp(i * 875, j * 818, 875, 818, net ? 875 : 438, net ? 818 : 409, 0.84)
  }
  return images
}
