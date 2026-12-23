"""3051CFC с диафрагмой 405C, DN100. Поток идёт вдоль −Z: рукоятка уравнительного стоит со стороны входа, дренажи сзади.
Источники: чертёж 00405-1001 л. 1, 2, 7 (наружная форма, 142,7 мм, обойма 28,58 мм, Ø157), 00813-0107-4485 с. 215 (d = 25,58 мм),
техзаметка 1595_2_01_AA с. 2–4 (угловой отбор, пластина 3,2 мм). Ход сверлений внутри блока и шейки учебный.
"""
from lib import *
import math
CY=-196.2;R=51.13;S=14.29;T=1.6;AX=4;VY=9        # центр трубы, радиус прохода, полутолщина обоймы и пластины, оси вентилей и дренажей
TOP=CY+R;ZT=T+1.65                               # верх прохода, ось углового отбора
bolts=[(x,z) for x in (-39,39) for z in (-24,24)]
# Лунка камеры под разделителем: та же форма, что в сечении модуля.
us=[i/14 for i in range(15)]
bowl=lambda x:turned((0,26),*[(14*u,25-11.5*max(0,1-u*u)**.72) for u in us],(14,26)).translate(V(x,0,0))
def line(d,g=0):
    """Канал стороны d (−1 HP, +1 LP) от трубы до седла отсечки; g — зазор среды."""
    z=-d*ZT                                      # HP до пластины (z>0), LP за ней
    return pipe(1.6-g,(0,TOP-(0 if g else 3),z),(0,-136,z),(d*5,-116,0)).fuse(pipe(2-g,(d*5,-116,0),(d*5,AX,0),(d*34.05,AX,0))).clean()
def chamber(d,g=0):
    """После седла: камера вентиля, подъём к разделителю, ветвь к уравнительному, ветвь к дренажу."""
    z=10 if d<0 else 9
    out=[rod(4-g,(d*(34+g),AX,0),(d*42.5,AX,0)),rod(2-g,(d*37.5,AX,0),(d*37.5,19.2,0)),
         rod(1.8-g,(d*22,19.8,z),(d*22,AX-1,z)),rod(1.75-g,(d*22,AX,z-1),(d*22,AX,28)),pipe(1.5-g,(d*19,VY,-26.3 if g else -24.2),(d*19,VY,-8),(d*19,20,-8))]
    if d<0: out.append(pipe(1.8-g,(-22,AX,z),(0,AX,z),(0,AX,15.4 if g else 15.6)))
    else: out+=[rod(1.7-g,(22,AX,20),(3,AX,20)),rod(4-g,(0,AX,15.5+g),(0,AX,24.05))]
    out=out[0].fuse(*out[1:]);assert out.isValid();return out
# Цельный блок с воротником.
b=block(-51.5,51.5,-9,25,-33,33,7).fuse(turned((0,-31),(13.5,-31),(20,-26),(24,-24),(24,-8),(0,-8))).clean()
arrow=[(8,-1.6),(-1,-1.6),(-1,-4.6),(-9,0),(-1,4.6),(-1,1.6),(8,1.6)]
for d in (-1,1): b=b.fuse(cq.Workplane('YZ').polyline([(y-17,z) for z,y in arrow]).close().extrude(24.5).val().mirror('YZ') if d<0 else cq.Workplane('YZ').polyline([(y-17,z) for z,y in arrow]).close().extrude(24.5).val())
cut=[bowl(-27),bowl(27)]
for d in (-1,1):
    cut+=[*seat((d*34,AX,0),(d,0,0),17.5),line(d),chamber(d),rod(7,(d*19,VY,-23.88),(d*19,VY,-40)),rod(3,(d*22,AX,27.9),(d*22,AX,34))]
cut+=[*seat((0,AX,15.5),(0,0,1),17.5)]+[rod(4.4,(x,-12,z),(x,30,z)) for x,z in bolts]
for i,c in enumerate(cut):
    b=b.cut(c);assert b.isValid(),i
# Шейка: пруток с двумя сверлениями; внизу расширяется к обойме.
neck=turned((0,-31.05),(13.5,-31.05),(13.5,-111),(14.29,-116),(14.29,-122),(0,-122)).cut(rod(78.55,(0,CY,-30),(0,CY,30)),line(-1),line(1)).clean()
# Обойма и пластина с четырьмя отверстиями — одна деталь. Острая кромка на входе, фаска на выходе.
D=25.58;P=20.4
ring=rod(78.5,(0,CY,-S),(0,CY,S)).cut(rod(R,(0,CY,T),(0,CY,30)),rod(R,(0,CY,-30),(0,CY,-T)))
bev=lambda x,y:cq.Solid.makeCone(D/2,D/2+1.4,1.4,V(x,y,-T+1.4),V(0,0,-1))
ring=ring.cut(*[s for x in (-P,P) for y in (-P,P) for s in (rod(D/2,(x,CY+y,-5),(x,CY+y,5)),bev(x,CY+y))],line(-1),line(1),rod(6.6,(64.5,CY,4),(80,CY,4))).clean()
# Центрирующее кольцо с выемками под шпильки.
cent=rod(91.5,(0,CY,-12),(0,CY,-8)).cut(rod(78.8,(0,CY,-20),(0,CY,0)),*[rod(8.2,(95.25*math.sin(a),CY+95.25*math.cos(a),-20),(95.25*math.sin(a),CY+95.25*math.cos(a),0)) for a in [math.pi*(j+.5)/12 for j in range(24)]],
  cq.Workplane('XY').polyline([(0,CY),(130,CY+110),(-130,CY+110)]).close().extrude(-20).val()).clean()
# Плечо трубы: воротниковый фланец с выступом и труба, ось +Y, y — расстояние от пластины.
L=204.5
spool=turned((R,16.3),(78.5,16.3),(78.5,17.9),(114.5,17.9),(114.5,40.2),(67.5,40.2),(57.15,75),(57.15,L),(R,L)).cut(*[rod(9.5,(95.25*math.sin(a),10,95.25*math.cos(a)),(95.25*math.sin(a),50,95.25*math.cos(a))) for a in [math.pi*(j+.5)/4 for j in range(8)]]).clean()
G=.12
# Среда дренажа за седлом — в местных осях клапана (см. common.vent).
out=rod(3.0,(0,-5.4,0),(0,8.4,0)).fuse(rod(1.38,(0,-6.65,0),(0,-5,0)),rod(1.58,(0,7,0),(12.6,7,0))).clean()
small=dict(tapH=line(-1,G),tapL=line(1,G),camH=chamber(-1,G),camL=chamber(1,G),out=out)
for n,p in dict(small,block=b,neck=neck,ring=ring).items(): print(n,len(p.Solids()),p.isValid())
for s in 'HL': # среда не выходит за сверления
    for m in ('tap','cam'):
        for q in (b,neck,ring):
            v=small[m+s].intersect(q).Volume(); assert v<.5,(m+s,v)
assert small['tapH'].intersect(small['tapL']).Volume()<1e-6 and small['camH'].intersect(small['camL']).Volume()<1e-6
assert small['tapH'].intersect(small['camH']).Volume()<1 and small['tapH'].intersect(small['camL']).Volume()<1e-6
save('CFC',dict(small,block=b,neck=neck,ring=ring,centering=cent,spool=spool),.14,.26)
