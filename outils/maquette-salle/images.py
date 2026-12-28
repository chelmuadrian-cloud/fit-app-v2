from PIL import Image, ImageDraw, ImageFilter
import glob, os, sys
D='/home/claude/carte/'; P=D+'page/'
Image.open(D+'sortie/carte.png').save(P+'carte.webp',quality=80,method=5)
for f in glob.glob(D+'sortie/gros-*.png'): Image.open(f).save(P+os.path.basename(f)[:-3]+'webp',quality=80,method=5)
# le morceau de carte avec « Toi » : bords fondus pour ne laisser aucune couture
m=Image.new('L',(420,420),0); ImageDraw.Draw(m).rounded_rectangle((26,26,393,393),40,fill=255); m=m.filter(ImageFilter.GaussianBlur(9))
for f in glob.glob(D+'sortie/pose-*.png'):
    i=Image.open(f).convert('RGBA'); i.putalpha(m); i.save(P+os.path.basename(f)[:-3]+'webp',quality=88,method=5)
print(sum(os.path.getsize(x) for x in glob.glob(P+'*'))//1024,'Ko', os.path.getsize(P+'carte.webp')//1024)
