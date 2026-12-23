"""3051CFA, крепление Pak-Lok, зонд размера 2 в трубе DN150.
Наружные размеры и расположение вентилей — чертёж 00485-1001 (листы 1–3), сечение зонда — 00821-0100-4809, рис. 2-5…2-7,
Pak-Lok — 00809-0100-4809, рис. 2-13, 2-19. Ход сверлений в голове и шейке учебный. Шейка и корпус Pak-Lok укорочены.
Поток идёт от +z к −z: щели на стороне +z, HP слева (−x), LP справа (+x).
"""
from lib import *
import math
PY,RI,RO=-274,77,84.1            # ось трубы, внутренний и наружный радиусы
VY=-13                           # ось трёх вентилей головы
SX,SZ=22,16                      # сёдла отсечных (±x) и уравнительного (z)
DY=10                            # ось дренажей в копланарном фланце
NB=-152                          # низ шейки, начало зонда
tube=lambda r,z1,z2:rod(r,(0,PY,z1),(0,PY,z2))
# ---- сечение зонда: точки (x, z), половина x ≥ 0
def outline(half): return half+[(-x,z) for x,z in reversed(half) if x>1e-6]
def prism(pts,y1,y2,off=0):
    w=cq.Workplane('XZ',origin=(0,y1,0)).polyline(pts).close()
    if off: w=w.offset2D(off,'arc')
    return w.extrude(-(y2-y1)).val()
rear=[(5.2*math.sin(a),-10-5.2*math.cos(a)) for a in [math.radians(v) for v in (100,84,68,52,36,20,8,0)]]
shell=[(0,9.8),(13.45,9.8),(13.45,3.6),(8.4,3.6),(6.2,2.2),(4.9,-.6),(4.5,-4),(4.9,-7.4)]+rear
high=[(0,8),(5.4,8),(5.4,6.2),(2.6,3.6),(0,2.6)]
outer=lambda y1,y2,off=0:prism(outline(shell),y1,y2,off)
TIP=PY-math.sqrt(RI**2-13.45**2)          # обе кромки упираются в стенку (РЭ, с. 35)
slots=[(PY+6,PY+70),(PY-70,PY-6)]
ports=[PY+k*RI for k in (-.79,-.19,.19,.79)]  # места тыльных отверстий учебные
def lowcore(d=0):
    y1,y2=TIP+3+d,NB-d
    s=outer(y1,y2,-1.2-d).cut(prism(outline(high),y1-1,y2+1,1.2+d),rod(4.1+d,(0,y1-1,-10),(0,y2+1,-10)))
    # передняя планка над плёнумом HP сплошная
    s=s.cut(block(-15,15,y1-1,y2+1,8-d,12))
    return max(s.Solids(),key=lambda v:v.Volume()) if len(s.Solids())>1 else s
def highcore(d=0): return prism(outline(high),TIP+3+d,NB-d,-d if d else 0)
slot=lambda d=0:[block(-1.1+d,1.1-d,a+d,b-d,7.5,9.8 if d else 11) for a,b in slots]
hole=lambda d=0:[rod(1.5-d,(s*10,y,3.6 if d else 2),(s*10,y,6)) for y in ports for s in (-1,1)]
beads=[block(-2.6,2.6,a-1.5,b+1.5,9.5,10.15,.8,'|Z').cut(block(-1.1,1.1,a,b,9,11)) for a,b in slots]
probe=outer(TIP,NB).fuse(*beads).cut(lowcore(),highcore(),rod(2.9,(0,TIP+3,-10),(0,NB-3,-10)),*slot(),*hole())
# ---- каналы. side −1 — HP, +1 — LP
r1=2.2
def rise(s,d=0):
    """Из камеры зонда вверх по шейке, затем к седлу отсечного вентиля."""
    z=5.2 if s<0 else -1.9
    end=(s*SX,VY,0)
    p=[(0,NB-1.2,z),(0,NB+3,z),(s*8,NB+26,0),(s*8,VY,0)]
    return join(pipe(r1-d,*p),ball(r1-d,p[-1]),rod(1.9-d,p[-1],(s*(SX+.01),VY,0)))
def after(s,d=0):
    """После седла: полость вентиля, подъём к разделителю, канал дренажа, ветвь к уравнительному."""
    ch=rod(4-d,(s*(SX+d),VY,0),(s*(SX+17-d),VY,0))
    up=rod(2.2-d,(s*27,VY,0),(s*27,14.4,0))
    dr=rod(1.5-d,(s*27,DY,0),(s*(42.5+.01-d),DY,0))
    if s<0: eq=pipe(1.7-d,(-30,VY,2),(0,VY,12.1),(0,VY,SZ+.01-d))
    else: eq=join(rod(1.7-d,(30,VY,2),(0,VY,20.2)),rod(4-d,(0,VY,SZ+d),(0,VY,SZ+8-d)))
    return ch,up,dr,eq
eqc,eqt=seat((0,VY,SZ),(0,0,1),33-SZ)
# ---- голова зонда с тремя вентилями и шейкой
bolts=[(x,z) for x in (-39,39) for z in (-24,24)]
hd=block(-48,48,-29,0,-33,33,8).fuse(rod(23,(0,-60,0),(0,-28,0)),rod(21,(0,NB,0),(0,-59,0)),
    turned((0,-37),(24.5,-37),(25,-33),(26.5,-28),(0,-28)),*[turned((0,y-1.6),(r,y-1.6),(r+.9,y),(r,y+1.6),(0,y+1.6)) for y,r in ((-46,23),)])
hd=hd.fuse(turned((0,-62),(21,-62),(23,-58),(0,-58)))
# кольцо-упор приварено к шейке, под ним сальниковая набивка не опускается
hd=hd.fuse(rod(29.4,(0,NB,0),(0,NB+5,0)))
cuts=[rise(-1),rise(1),eqc,eqt]
for s in (-1,1):
    cuts+=[*after(s)[:2],after(s)[3],rod(7,(s*(SX+16.99),VY,0),(s*80,VY,0)),rod(8,(s*27,-1.7,0),(s*27,1,0)).cut(rod(4,(s*27,-2,0),(s*27,2,0)))]
cuts+=[rod(4.6,(x,-40,z),(x,2,z)) for x,z in bolts]
head=hd.cut(*cuts)
# ---- копланарный фланец
bowl=turned((0,13.4),(4,13.6),(8,15.3),(11,18.2),(13,21.3),(14.2,25.1),(0,25.1))
fl=block(-51.5,51.5,.4,25,-33,33,7).cut(block(-13,13,-1,9,-40,40))
fl=fl.cut(*[block(min(a,b),max(a,b),-1,3.2,-40,40) for a,b in ((-60,-45),(45,60))])
fc=[rod(4.6,(x,-1,z),(x,26,z)) for x,z in bolts]
for s in (-1,1):
    _,up,dr,_=after(s)
    fc+=[up,dr,bowl.translate(V(s*27,0,0)),rod(7,(s*42.5,DY,0),(s*60,DY,0))]
flange=fl.cut(*fc)
# ---- Pak-Lok
pipecut=tube(RO,-60,60)
studs=[(37.5*math.sin(a),37.5*math.cos(a)) for a in [math.radians(v) for v in (60,180,300)]]
body=turned((0,-212),(29,-212),(29,-193),(41,-183),(41,-132),(48,-122),(48,-94),(47,-92.5),(0,-92.5)).cut(pipecut,
    rod(29.8,(0,-158,0),(0,-90,0)),rod(17.6,(0,-220,0),(0,-157,0)),*[rod(5,(x,-116,z),(x,-90,z)) for x,z in studs])
weld=turned((28.9,-214),(39,-214),(36,-196),(28.9,-187.5)).cut(tube(RO,-60,60),body)
follower=rod(29.5,(0,-131.5,0),(0,-74,0)).cut(rod(21.3,(0,-140,0),(0,-70,0)))
plate=cq.Workplane('XZ',origin=(0,-74,0)).circle(48).extrude(-12).edges().chamfer(1).val()
plate=plate.cut(rod(23.6,(0,-80,0),(0,-50,0)),*[rod(5.6,(x,-80,z),(x,-50,z)) for x,z in studs])
rings=[rod(29.5,(0,y,0),(0,y+4.9,0)).cut(rod(21.2,(0,y-1,0),(0,y+9,0))) for y in (-146.9,-141.8,-136.7)]
# ---- труба
L1,L2=-170,96
pipeb=tube(RO,L1,L2).cut(tube(RI,L1-5,L2+5),rod(17,(0,PY,0),(0,PY+100,0)))
# ---- среда
D=.12
def wet(*s): return join(*s)
tapH=wet(highcore(D),*slot(D),rise(-1,D)).cut(rod(9,(-SX,VY,0),(-SX-9,VY,0)))
tapL=wet(lowcore(D),*hole(D),rise(1,D)).cut(rod(9,(SX,VY,0),(SX+9,VY,0)))
cam=[wet(*after(s,D)) for s in (-1,1)]
P={'head':head,'flange':flange,'body':body,'weld':weld,'follower':follower,'plate':plate,'packing':rings,'probe':probe,'pipe':pipeb,
   'tapH':tapH,'tapL':tapL,'camH':cam[0],'camL':cam[1]}
def check():
    """Каждая среда — одно тело, не выходит за стенки и не касается среды другого узла."""
    metal=['head','flange','body','probe','pipe','follower','plate']
    for w in ('tapH','tapL','camH','camL'):
        assert len(P[w].Solids())==1,(w,len(P[w].Solids()))
        for m in metal:
            v=P[w].intersect(P[m]).Volume();assert v<.02,(w,m,v)
    ws=['tapH','tapL','camH','camL']
    for i,a in enumerate(ws):
        for b in ws[i+1:]:
            if {a,b} in ({'tapH','camH'},{'tapL','camL'}): continue     # их разделяет седло отсечного вентиля
            m=P[a].cut(ball(5,(0,VY,SZ))) if a=='camH' else P[a]        # камеры HP и LP сходятся только у седла уравнительного
            d=m.distance(P[b]);print(a,b,'стенка',round(d,2));assert d>.9
if __name__=='__main__':
    check();save('CFA',P,.16,.3)
