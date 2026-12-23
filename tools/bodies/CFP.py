"""3051CFP: блок 305 традиционного исполнения сбоку от трубы и корпус 1195 из двух половин.
Размеры по 00813-1000-4485 с. 25 и 46 (межосевое 53,98; проточка Ø27,86; пластина 4,11) и рис. 8 в 00813-0107-4485.
Оси вентилей, отборов и трубы лежат в одной плоскости y = 5. Форма отливок и трассы сверлений учебные."""
from lib import *
Y,PZ=5,-135          # высота осей и ось трубы
F=52                 # грани блока под дренажи (+z) и под приливы 1195 (−z)
EQ=(8,0,12)          # седло уравнительного: ось сдвинута от середины, как на чертеже
BORE,OD=13.93,16.7   # проточка и наружный радиус трубы 1 дюйм
def along(s):        # тело вращения вокруг Y → ось трубы вдоль x
    return s.rotate(V(0,0,0),V(0,0,1),-90).translate(V(0,Y,PZ))
def ear(d,z1,z2,r):
    """Овальный фланец под две шпильки 7/16: шаг 41,3 мм."""
    a=[rod(r,(27*d,Y,z1),(27*d,Y,z2))]
    w=cq.Workplane('XY',origin=(27*d,Y,z1))
    for e in (-1,1):
        q=9.6;p=[(-r*.93,e*4.5),(-q*.86,e*24.5),(q*.86,e*24.5),(r*.93,e*4.5)]
        a+=[rod(q,(27*d,Y+e*20.65,z1),(27*d,Y+e*20.65,z2)),w.polyline(p).close().extrude(z2-z1).val()]
    return a
def ports(z1,z2):
    return [rod(5.6,(27*d,Y+e*20.65,z1),(27*d,Y+e*20.65,z2)) for d in (-1,1) for e in (-1,1)]
# --- Блок вентилей
drill={-1:{},1:{}};wells=[]
for d in (-1,1):
    x=27*d;ch,th=seat((33*d,Y,0),(d,0,0),18.5);wells.append(th)
    q=drill[d]
    q['tap']=lambda k,x=x,d=d:[rod(2.2-k,(x,Y,-F-.2),(x,Y,2.2)),rod(1.9-k,(x,Y,0),(33*d,Y,0))]
    q['cam']=lambda k,x=x,d=d:[rod(4-k,(33*d,Y,0),(42.5*d,Y,0)),rod(2-k,(38*d,Y,0),(38*d,21,0)),
        rod(1.9-k,(x,Y,8),(x,Y,43.01)),rod(1.9-k,(x,Y,8),(x,18,8)),ball(1.9-k,(x,Y,8))]
ex,ey,ez=EQ;ch,th=seat(EQ,(0,-1,0),26);wells.append(th)
eqH=lambda k:[pipe(1.9-k,(-27,Y,ez),(ex,Y,ez),(ex,ey,ez))]
eqL=lambda k:[pipe(1.9-k,(27,Y,ez),(27,-9,ez),(ex+1,-9,ez)),rod(4-k,(ex,0,ez),(ex,-17,ez))]
bowl=turned((0,12.8),*[(14.1*i/8,12.8+11.2*(i/8)**2) for i in range(1,9)],(14.1,30),(0,30))
b=block(-46,46,-23,25,-40,40,5).fuse(*[block(*sorted((40*d,51.5*d)),Y-15,Y+15,-15,15,5,'|X') for d in (-1,1)],
    rod(15,(ex,-26,ez),(ex,-20,ez)),*[s for z in ((-F,-39),(39,F)) for d in (-1,1) for s in ear(d,*z,17)],
    *[block(-27,27,Y-15,Y+15,*sorted((s*39,s*(F-.01)))) for s in (-1,1)]).clean()
b=b.cut(*wells,*ports(-F-1,-39),*ports(39,F+1),*[rod(7.02,(27*d,Y,43),(27*d,Y,F+1)) for d in (-1,1)],
    *[bowl.translate(V(27*d,0,0)) for d in (-1,1)],*[rod(16.2,(27*d,23.3,0),(27*d,26,0)) for d in (-1,1)],
    *[rod(4.15,(39*d,.2,z),(39*d,26,z)) for d in (-1,1) for z in (-24,24)],
    *[s for d in (-1,1) for k in ('tap','cam') for s in drill[d][k](0)],*eqH(0),*eqL(0))
# --- Половина корпуса 1195: квадратный фланец, гнездо трубы, рука с овальным фланцем
def half(d):
    s=lambda a,b:sorted((a*d,b*d))
    body=block(*s(2.3,20),Y-39,Y+39,PZ-39,PZ+39,10,'|X')
    hub=along(turned((0,3),(0,50),(21.5,50),(22.5,49),(22.5,26),(27,20.5),(27,3)))
    if d<0: hub=hub.mirror('YZ')
    pts=[(2.3,-101),(2.3,-91),(14,-68),(14,-61.5),(39,-61.5),(43,-72),(43,-116),(10,-124)]
    arm=cq.Workplane('XZ',origin=(0,Y+10,0)).polyline([(x*d,z) for x,z in pts]).close().extrude(20).edges('|Y').fillet(1.6).val()
    body=body.fuse(hub,arm,*ear(d,-62,-52.15,14.4)).clean()
    lead=lambda k:[rod(2.3-k,(27*d,Y,-52.25),(27*d,Y,-65)),rod(1.5-k,(27*d,Y,-65),(3.3*d,Y,PZ+12.6)),ball(2.3-k,(27*d,Y,-65))]
    body=body.cut(rod(BORE,(0,Y,PZ),(60*d,Y,PZ)),rod(OD+.05,(21*d,Y,PZ),(60*d,Y,PZ)),*lead(0),
        *[rod(5.5,(0,Y+i*28,PZ+j*28),(30*d,Y+i*28,PZ+j*28)) for i in (-1,1) for j in (-1,1)],
        *[rod(5.6,(27*d,Y+e*20.65,-70),(27*d,Y+e*20.65,-50)) for e in (-1,1)],
        rod(20.6,(2*d,Y,PZ),(3.3*d,Y,PZ)).cut(rod(18,(1.9*d,Y,PZ),(3.4*d,Y,PZ))),
        rod(10.8,(27*d,Y,-53.1),(27*d,Y,-52)).cut(rod(8.2,(27*d,Y,-54),(27*d,Y,-51))))
    seals=[rod(20.5,(2.15*d,Y,PZ),(3.2*d,Y,PZ)).cut(rod(18.1,(1.9*d,Y,PZ),(3.4*d,Y,PZ)))]
    face=rod(10.7,(27*d,Y,-53.05),(27*d,Y,-52.02)).cut(rod(8.3,(27*d,Y,-54),(27*d,Y,-51)))
    return body,lead,seals[0],face
hb,hl,hs,hf=half(-1);lb,ll,ls,lf=half(1)
# --- Пластина: одно отверстие Ø12,70, острая входная кромка, фаска на выходе; хвостовик с меткой
outline=cq.Workplane('YZ',origin=(-2.055,0,0)).polyline([(Y-39,PZ-39),(Y-13,PZ-64),(Y+13,PZ-64),(Y+39,PZ-39),(Y+39,PZ+39),(Y-39,PZ+39)]).close().extrude(4.11).edges('|X').fillet(6).val()
plate=outline.cut(rod(6.35,(-3,Y,PZ),(3,Y,PZ)),along(turned((0,-1),(6.35,-1),(9.45,2.1),(0,2.1))),rod(2.6,(-3,Y,PZ-58),(3,Y,PZ-58)),
    *[rod(5.15,(-3,Y+i*28,PZ+j*28),(3,Y+i*28,PZ+j*28)) for i in (-1,1) for j in (-1,1)])
# --- Трубы с приварными встык фланцами 1 дюйм, класс 150 (длина сокращена)
def tube(d,L):
    p=[(BORE,21.2),(OD,21.2),(OD,L-58),(OD+.9,L-57),(OD+.9,L-54),(OD,L-53),(OD,L-46),(24.6,L-17),(27,L-14.3),(53,L-14.3),(54,L-13.3),(54,L-2.6),(53,L-1.6),(25.4,L-1.6),(25.4,L),(BORE,L)]
    s=along(turned(*p))
    if d<0: s=s.mirror('YZ')
    from math import sin,cos,pi
    return s.cut(*[rod(7.9,(d*(L-20),Y+39.7*sin(pi/4+k*pi/2),PZ+39.7*cos(pi/4+k*pi/2)),(d*(L+2),Y+39.7*sin(pi/4+k*pi/2),PZ+39.7*cos(pi/4+k*pi/2))) for k in range(4)])
bead=along(turned((OD+.05,50.15),(21.4,50.15),(20.4,52.4),(17.6,54.6),(OD+.05,55)))
nut=hexa(17.5,0,9.5).intersect(turned((0,0),(9.2,0),(10.1,.9),(10.1,8.6),(9.2,9.5),(0,9.5)).rotate(V(0,0,0),V(0,1,0),7.5)).cut(rod(5,(0,-1,0),(0,11,0)))
k=.12
one=lambda a:join(*a)
parts=dict(block=b,bodyH=hb,bodyL=lb,sealH=hs,sealL=ls,faceH=hf,faceL=lf,plate=plate,pipeH=tube(-1,264),pipeL=tube(1,172),bead=[bead,bead.mirror('YZ')],nut=nut,
    leadH=one(hl(k)),leadL=one(ll(k)),tapH=one(drill[-1]['tap'](k)),tapL=one(drill[1]['tap'](k)),
    camH=one(drill[-1]['cam'](k)+eqH(k)),camL=one(drill[1]['cam'](k)+eqL(k)),
    outH=join(rod(2.95,(-27,Y,48.2),(-27,Y,60)),rod(1.55,(-27,Y,59),(-27,-6.9,59))),outL=join(rod(2.95,(27,Y,48.2),(27,Y,60)),rod(1.55,(27,Y,59),(27,-6.9,59))))
save('CFP',parts,.14,.3)
