# la carte : ce que l'on rend, en pixels
W,H,HH=3500,4090,4100; T0=420
VUE={'az':42,'el':36,'d':150,'f':9300,'fb':3600,'cible':[17.2,-.2,10.2],'elf':16.3,'x0':-95,'y0':-190}
POSTES=[
 V(id='tapis',s='h',x=4.2,z=1.75), V(id='tapis',s='h',x=5.5,z=1.75), dict(id='tapis',s='f',x=6.8,z=1.75,ph=.3,nom='Léa',haut='#ff6f59',bas='#1d2733'),
 V(id='elliptique',s='h',x=8.2,z=1.75), V(id='velo',s='h',x=9.4,z=1.75), dict(id='velo',s='h',x=10.6,z=1.75,ph=.2,nom='Malik',haut='#ffd21f',bas='#12181e'), V(id='escalier',s='h',x=11.8,z=1.75),
 V(id='tirv',s='f',x=2.9,z=4.5), dict(id='tirh',s='f',x=4.7,z=4.8,ph=.42,nom='Nora',haut='#8f7bff',bas='#171c2b'), V(id='press',s='f',x=6.8,z=5.1), V(id='tri',s='f',x=8.6,z=4.4),
 V(id='rameur',s='h',x=10.4,z=4.8), V(id='rameur',s='h',x=11.7,z=4.8), V(id='rameur',s='h',x=13.0,z=4.8), V(id='ski',s='h',x=14.6,z=4.4), V(id='ski',s='h',x=15.9,z=4.4),
 dict(id='dc',s='h',x=6.45,z=8.1,ph=.4,nom='Sam',haut='#e5484d',bas='#22262e',y=.03), V(id='sqb',s='h',x=8.7,z=8.0,y=.03), dict(id='dch',s='f',x=10.6,z=8.1,ph=.4,nom='Inès',haut='#2fbf71',bas='#14202b',y=.03),
 V(id='trac',s='h',x=3.3,z=11.2), V(id='incl',s='h',x=5.6,z=11.3,cache=C),
 V(id='spush',s='h',x=3.6,z=14.4,r=90), V(id='step',s='h',x=10.6,z=14.4,cache=C),
 dict(id='canape',s='h',x=14.35,z=8.97,y=.13,assis=1,ph=0,nom='Jonas',haut='#3fd6cd',bas='#10283f'), dict(id='canape2',s='f',x=15.72,z=8.97,y=.13,assis=1,ph=0,nom='Maya',haut='#f2a7b5',bas='#2a3140'),
 # dehors
 dict(id='basket',s='h',x=5.6,z=27.0,y=-.02,r=-98,air=1,ph=0,nom='Théo',haut='#7a3ff2',bas='#1a1430'), dict(id='dribble',s='f',x=10.6,z=24.6,y=-.375,r=38,ph=0,nom='Eva',haut='#f4f7f8',bas='#c0392b'),
 dict(id='foot',s='h',x=28.4,z=10.6,y=-.375,r=28,ph=0,nom='Luca',haut='#e5484d',bas='#f1f4f6'),
 dict(id='unihockey',s='h',x=26.6,z=27.8,y=-.375,r=52,ph=0,nom='Tim',haut='#ffd21f',bas='#14202b'),
 dict(id='run',s='f',x=15.4,z=33.2,y=-.385,r=90,ph=.0,nom='Zoé',haut='#3fd6cd',bas='#1d2733'),
 dict(id='cycliste',s='h',x=12.6,z=38.8,y=-.385,r=90,ph=.2,nom='Marc',haut='#2f7bd9',bas='#12181e'),
 dict(id='raquettes',s='f',x=-10.6,z=10.4,yn=0,r=55,ph=0,nom='Anna',haut='#d9480f',bas='#22384c'),
]
C1=dict(nom='Toi',s='h',haut='#eef3f5',bas='#12181e')
TOI={
 'salle':dict(C1,id='mil',x=4.1,z=8.5,r=42,ph=.5,y=.03), 'basket':dict(C1,id='dribble',x=8.2,z=29.2,y=-.375,r=30,ph=0), 'foot':dict(C1,id='foot',x=31.6,z=6.0,y=-.375,r=56,ph=0),
 'unihockey':dict(C1,id='unihockey',x=30.2,z=24.2,y=-.375,r=48,ph=0), 'course':dict(C1,id='run',x=21.6,z=33.2,y=-.385,r=90,ph=.5), 'velo':dict(C1,id='cycliste',x=27.5,z=38.8,y=-.385,r=90,ph=.6), 'raquettes':dict(nom='Toi',s='h',haut='#d9480f',bas='#22384c',id='raquettes',x=-13.6,z=14.2,yn=1,r=-14,ph=0),
}
GROS={
 'toi-salle':(64,8,11,1.9,2000,0,0), 'toi-basket':(24,8,8.4,1.35,2000,0,0), 'toi-foot':(76,8,8.4,1.35,2000,0,0), 'toi-unihockey':(50,8,8.4,1.35,2000,0,0), 'toi-course':(40,8,8.4,1.35,2000,0,0), 'toi-velo':(42,8,8.8,1.35,2000,0,0), 'toi-raquettes':(-24,5,8.4,1.35,2000,0,0),
 'Léa':(3,8,5.8,1.2,1750,0,0),'Sam':(28,13,8.0,.75,2150,0,0),'Inès':(22,13,7.6,.75,2150,0,0),'Malik':(30,9,7.8,1.05,2150,0,0),'Nora':(34,11,8.0,.8,2150,0,0),'Jonas':(16,12,5.6,.85,2150,0,0),'Maya':(44,12,5.6,.8,2150,0,0),
 'Théo':(-46,7,8.6,1.45,1950,-1.0,0),'Eva':(12,9,7.6,1.05,2150,0,0),'Luca':(62,9,7.8,1.05,2150,0,0),'Tim':(66,9,7.8,1.05,2150,0,0),'Zoé':(44,8,7.8,1.1,2150,0,0),'Marc':(40,8,8.2,1.05,2150,0,0),'Anna':(66,8,7.8,1.05,2150,0,0),
}
