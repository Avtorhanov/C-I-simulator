"""3051CD: трёхвентильный блок 305 Coplanar, импульсные трубки и фильтр на газопроводе.
Размеры блока — 00813-0100-4733 Rev SD, рис. 22, с. 41: толщина 1,25 дюйма (y −7…25), порты ½–14 NPT снизу,
межосевое 53,98 мм (здесь 54). Топология каналов — там же, рис. 4, с. 6. Ход сверлений внутри блока условный.
Седла всех пяти вентилей лежат в одной плоскости y = H. Процесс подходит к седлу отсечки сзади, косым
сверлением из порта; полость за седлом пересекает продольный канал: внутрь — к разделителю и уравнительному,
наружу — к дренажу.
"""
from lib import *
import math
H=10; E=.12                      # плоскость вентилей; зазор среды до стенки
NX,NZ=.6264,.7795                # нормаль скошенной грани, как в units/CD.js
FACE=(66,22.25); DEEP=34         # середина грани и глубина седла отсечки
def iso(d,k): return (d*(FACE[0]-NX*k),H,FACE[1]-NZ*k)
X=lambda d,p:(d*p[0],p[1],p[2])
EQ=(8,H,6.5)

def process(d,e=0):
    "порт → косое сверление → седло отсечки"
    q=iso(d,DEEP+5)
    return [rod(9.3-e,(d*27,-7-e*9,0),(d*27,2.6-e,0)),pipe(2.2-e,(d*29.5,1,-1.4),q,iso(d,DEEP-.02+e))]
def chamber(d,e=0):
    "за седлом: полость отсечки, продольный канал, подъём к разделителю, ветвь уравнительного"
    out=[rod(4-e,iso(d,DEEP-e),iso(d,9+e)),rod(2.3-e,(d*27,H,0),(d*27,14,0)),ball(2.3-e,(d*27,H,0))]
    if d<0: out+=[rod(1.9-e,(-60+e,H,0),(8,H,0)),pipe(1.9-e,(6,H,0),(8,H,0),(8,H,EQ[2]-e))]
    else: out+=[rod(1.9-e,(27,H,0),(60-e,H,0)),rod(4-e,(8,H,EQ[2]+e),(8,H,24.5-e)),rod(1.9-e,(27,H,0),(8,H,16))]
    return out
def vented(d,e=0):
    "за седлом дренажа: полость и выход вниз"
    return [rod(4-e,(d*(60+e),H,0),(d*(71-e),H,0)),rod(2.4-e,(d*66,H,0),(d*66,-7,0))]
def bowl(d,r=14.1,dep=12.15):
    pts=[(0,25.2)]+[(0,25-dep)]+[(r*i/10,25-dep+(dep-1)*(i/10)**2) for i in range(1,11)]+[(r,25.2)]
    return turned(*pts).translate(V(d*27,0,0))

plan=[(-80,-11),(-52,-33.5),(52,-33.5),(80,-11),(80,11),(52,33.5),(-52,33.5),(-80,11)]
body=cq.Workplane('XZ').polyline([(x,-z) for x,z in plan]).close().extrude(-32).translate((0,-7,0)).edges('|Y').fillet(1).faces('|Y').edges().chamfer(.8).val()
arch=cq.Workplane('XY').moveTo(-23,23.5).lineTo(-23,42).threePointArc((0,65),(23,42)).lineTo(23,23.5).close().extrude(5).translate((0,0,33.5)).val()
body=body.fuse(arch)
cuts=[]
for d in (-1,1):
    cuts+=process(d)+chamber(d)+vented(d)+[bowl(d),rod(5.6,(d*66,-8,0),(d*66,2,0))]
    cuts+=[seat(iso(d,DEEP),(d*NX,0,NZ),DEEP)[1],seat((d*60,H,0),(d,0,0),20)[1]]
    cuts+=[rod(4.3,(d*39,-8,z),(d*39,26,z)) for z in (-24,24)]
cuts.append(seat(EQ,(0,0,1),27)[1])
body=body.cut(*cuts).clean()

# Импульсная трубка Ø12×2: от порта вниз с постоянным уклоном к отбору. Перепутанная — к чужому порту, в обход соседней.
Y=-165;R=45;T=92
def sweep(pts,r):
    "Труба по ломаной; повороты — касательные дуги."
    P=[V(*p) for p in pts];seg=[];a=P[0]
    for i in range(1,len(P)-1):
        u=(P[i-1]-P[i]).normalized();v=(P[i+1]-P[i]).normalized();k=11
        s,t=P[i]+u*k,P[i]+v*k
        c=(u+v).normalized();half=u.getAngle(v)/2;L=k/math.cos(half);rad=k*math.tan(half)
        m=P[i]+c*(L-rad)
        seg+=[cq.Edge.makeLine(a,s),cq.Edge.makeThreePointArc(s,m,t)];a=t
    seg.append(cq.Edge.makeLine(a,P[-1]))
    wire=cq.Wire.assembleEdges(seg);o=P[0];n=(P[1]-P[0]).normalized()
    prof=cq.Workplane(cq.Plane(origin=o.toTuple(),xDir=(0,0,1),normal=n.toTuple())).circle(r)
    return prof.sweep(cq.Workplane(obj=wire),transition='right').val()
runs={'':[(27,-1,0),(27,-36,0),(T,-60,0),(T,-104,0)],'X':[(27,-1,0),(27,-32,0),(14,-42,15),(-60,-60,15),(-T,-70,0),(-T,-104,0)]}
out=dict(block=body)
for n,p in runs.items():
    q=[(p[0][0],p[0][1]-.2,p[0][2])]+p[1:]
    out['tube'+n]=sweep(p,6).cut(sweep([(p[0][0],0,p[0][2])]+p[1:-1]+[(p[-1][0],-105,p[-1][2])],4))
    out['line'+n]=sweep(q,4-E)

fit=turned((6.05,-8),(9.2,-8),(9.2,.5),(4,.5),(4,-1),(6.05,-1))          # штуцер в порту
nut=hexa(20,-20,-8).cut(rod(6.05,(0,-21,0),(0,-7,0)))
out['fitting']=fit.fuse(nut).clean().translate(V(27,0,0))
spout=turned((2.4,-17),(4,-17),(4,-7),(5.5,-7),(5.5,1.5),(2.4,1.5)).fuse(hexa(13,-11,-7).cut(rod(3,(0,-12,0),(0,-6,0)))).clean()
out['spout']=spout.translate(V(66,0,0))                                                   # выход дренажа вниз
for n,d in (('H',-1),('L',1)):
    pr=process(d,E);pr[0]=rod(9.3-E,(d*27,.62,0),(d*27,2.6-E,0))       # в порту среда только над штуцером
    out['proc'+n]=join(*pr)
    out['cham'+n]=join(*chamber(d,E))
v=vented(1,E);v[1]=rod(2.4-E,(66,H,0),(66,-16.9,0));out['vented']=join(*v)

# Правая половина газопровода с фланцем и бобышкой отбора; левая — поворот на 180°.
half=rod(R+5,(30,Y,0),(190,Y,0)).fuse(rod(70,(30,Y,0),(44,Y,0)),rod(13,(T,Y+40,0),(T,Y+66,0)))
bolt=[(59*math.sin(math.pi*(j+.5)/4),59*math.cos(math.pi*(j+.5)/4)) for j in range(8)]
half=half.cut(rod(R,(29,Y,0),(191,Y,0)),rod(4,(T,Y+40,0),(T,Y+63,0)),rod(6.05,(T,-104.3,0),(T,-98,0)),*[rod(5,(29,Y+c,s),(45,Y+c,s)) for s,c in bolt]).clean()
out['pipe']=half
out['tap']=rod(4-E,(T,Y+43.5,0),(T,-104.1,0))
out['studs']=[rod(4.4,(-56,Y+c,s),(56,Y+c,s)) for s,c in bolt]
out['case']=rod(53,(-28,Y,0),(28,Y,0)).cut(rod(R,(-29,Y,0),(29,Y,0))).fuse(rod(R+.5,(-24,Y,0),(-21.2,Y,0)).cut(rod(40,(-25,Y,0),(-20,Y,0)))).clean()
# Кассета: обойма, решётка (ставится с двух сторон) и гофрированная сетка между ними.
frame=rod(R-.2,(-21,Y,0),(21,Y,0)).cut(rod(42,(-22,Y,0),(22,Y,0)))
holes=[(10.4*i+5.2*(j%2),9*j) for i in range(-5,6) for j in range(-5,6) if math.hypot(10.4*i+5.2*(j%2),9*j)<38]
six=cq.Workplane('YZ').pushPoints([(b,a) for a,b in holes]).polygon(6,8.6).extrude(6).translate((-3,Y,0)).val()
out['frame']=frame
out['grid']=rod(41.9,(-1.2,Y,0),(1.2,Y,0)).cut(six)
P=10.5;zz=[((13 if j%2 else -13),Y+P/2*j) for j in range(-9,10)]; W=.7     # гофр: шаг, вершины, полутолщина полотна
def leaf(a,b):
    n=(V(b[0],b[1],0)-V(a[0],a[1],0)).normalized();n=V(-n.y,n.x,0)*W
    return cq.Workplane('XY').polyline([(p[0]+k*n.x,p[1]+k*n.y) for p,k in ((a,1),(b,1),(b,-1),(a,-1))]).close().extrude(90).val()
folds=[rod(W,(x,y,0),(x,y,90)) for x,y in zz]
out['mesh']=join(*[leaf(a,b) for a,b in zip(zz,zz[1:])],*folds).translate(V(0,0,-45)).intersect(rod(41.9,(-16,Y,0),(16,Y,0)))
if __name__=='__main__': save('CD',out,.14,.34)
