"""Тела преобразователя температуры (CadQuery 2.7+): корпус J5, заводская крышка, «таблетка».
Запуск: python3 tools/bodies/TT644.py → core/temp/bodies.js (глобал TempBodies, распаковка в core/temp/parts.js).
Размеры — лист 00813-0100-4728 Rev WH, рис. 9 (корпус J5) и рис. 11 («таблетка»), остальное снято по фото прибора.
Оси корпуса: z от основания к крышке, y вверх (площадка таблички), x вправо (кабельный ввод). Начало — центр основания.
Оси «таблетки»: z от основания к клеммам, y к клеммам 1–6. Начало — центр нижней грани.
"""
from pathlib import Path
from math import sin,cos,radians,pi,atan2,degrees
import base64,struct
import cadquery as cq
OUT=Path(__file__).resolve().parents[2]/'core'/'temp'/'bodies.js'
V=cq.Vector
SEAT=63.0      # стык крышки с корпусом
def rod(r,a,b):
    v=V(*b)-V(*a);return cq.Solid.makeCylinder(r,v.Length,V(*a),v)
def block(x1,x2,y1,y2,z1,z2,r=0,axis='|Z'):
    w=cq.Workplane('XY').box(x2-x1,y2-y1,z2-z1)
    if r:w=w.edges(axis).fillet(r)
    return w.val().translate(V((x1+x2)/2,(y1+y2)/2,(z1+z2)/2))
def turned(pts):
    """Тело вращения вокруг Z по точкам (r, z)."""
    return cq.Workplane('XZ').polyline(pts).close().revolve(360,(0,0),(0,1)).val()
def join(a,*s): return a.fuse(*s).clean() if s else a
def spin(s,a): return s.rotate(V(0,0,0),V(0,0,1),a)
def thread(r1,r2,z1,z2,pitch):
    """Зубчатый профиль резьбы: точки (r, z) от z1 к z2, r1 — впадина, r2 — вершина."""
    n=int(round((z2-z1)/pitch));p=[]
    for i in range(n):
        z=z1+i*pitch;p+=[(r1,z),(r2,z+pitch*.42),(r2,z+pitch*.58)]
    return p+[(r1,z2)]

def housing():
    # Стакан Ø78, скругление у основания, расширение у стыка с крышкой
    s=turned([(0,0),(36,0),(38.4,2.4),(38.8,SEAT-9),(39.2,SEAT-6),(39.2,SEAT),(0,SEAT)])
    # Площадка таблички сверху
    s=join(s,block(-23.5,23.5,8,40.6,3.5,SEAT-1.2,1.2,'|Y'))
    # Проушины у основания: межосевое 96, толщина 9
    for a in (0,90,180,270):
        s=join(s,spin(join(rod(8,(48,0,0),(48,0,9)),block(30,48,-8,8,0,9)),a))
    # Вводы под 90°: нижний под датчик, правый кабельный. Ось каждого смещена к краю на 22 мм
    bosses=[(rod(14.8,(-22,-57,16.4),(-22,0,16.4)),),(rod(14.8,(57,-22,16.4),(0,-22,16.4)),)]
    for b in bosses:s=join(s,*b)
    s=join(s,block(-36.8,-7.2,-55.5,-10,0,14,1),block(10,55.5,-36.8,-7.2,0,14,1))
    # Приливы под винты заземления
    s=join(s,block(-29.8,-15.2,-48,-10,10,55,1.6,'|Z'),block(10,48,-29.8,-15.2,10,46,1.6,'|Z'))
    s=s.cut(turned([(38.4,SEAT-1.4),(45,SEAT-1.4),(45,SEAT+5),(39.2,SEAT+5),(39.2,SEAT-1.4+.01)]))
    # Полость, резьба под крышку, бобышки M4 под «таблетку»
    cav=turned([(0,5),(31.5,5),(33,6.5),(33,46),*thread(33.2,34.8,46,SEAT-3,2),(35.4,SEAT-2.6),(35.4,SEAT+1),(0,SEAT+1)])
    for x in (-16.5,16.5):cav=cav.cut(rod(4.6,(x,0,4),(x,0,26)))
    s=s.cut(cav)
    for x in (-16.5,16.5):s=s.cut(rod(1.7,(x,0,14),(x,0,27)))
    # Каналы вводов с заходом резьбы
    s=s.cut(rod(9.2,(-22,-58,16.4),(-22,-18,16.4)),rod(9.2,(58,-22,16.4),(18,-22,16.4)),
            rod(10.2,(-22,-58,16.4),(-22,-34,16.4)),rod(10.2,(58,-22,16.4),(34,-22,16.4)))
    for a in (0,90,180,270):s=s.cut(spin(rod(3.4,(48,0,-1),(48,0,10)),a))
    s=s.cut(rod(2,(-22.5,-43,40),(-22.5,-43,56)),rod(2,(43,-22.5,30),(43,-22.5,47)))
    # Отверстия под заклёпки таблички
    for x in (-19.5,19.5):s=s.cut(rod(1.5,(x,34,33),(x,41,33)))
    return s

def lid():
    """Крышка 03031-0292-0001: глухая, шесть скосов под ключ, шесть выемок по краю, юбка с резьбой. z = 0 — стык."""
    s=turned([(0,8.6),(26.6,8.6),(27.4,9.4),(27.4,11.2),(28.4,12),(33.6,12),(38.6,7.2),(39.4,6),(39.4,.7),(38.7,0),
              (34.2,0),(34.2,-.3),(32.9,-.3),(32.9,-3),(34.1,-3.4),*[(r,-z) for r,z in thread(32.9,34.4,3.4,15.4,2)],
              (32.4,-16),(30.8,-16),(30.8,1.5),(27,5.4),(0,5.4)])
    # Скосы между приливами: от центра к краю, глубже у обода
    ramp=cq.Workplane('XZ').polyline([(27.2,13),(27.2,9.2),(41,3.6),(41,13)]).close().extrude(13.4,both=False).val().translate(V(0,6.7,0))
    for i in range(6):s=s.cut(spin(ramp,30+60*i))
    nick=block(37.3,41,-5.4,5.4,2.4,9)
    for i in range(6):s=s.cut(spin(nick,60*i))
    return s

def ring_text(rows):
    """Рельефная надпись на крышке по дуге. rows: (текст, радиус, кегль, снизу, шаг)."""
    out=[]
    for txt,r,size,low,k in rows:
        glyph=lambda c:cq.Workplane('XY').text(c,size,1.5,font='Liberation Sans',kind='bold',combine=False)
        w=[size*.34 if c==' ' else size*.42 if c=='-' else glyph(c).combine().val().BoundingBox().xlen+size*.1 for c in txt]
        a=-sum(w)*k/2
        for c,q in zip(txt,w):
            m=a+q*k/2;a+=q*k
            if c==' ':continue
            ang=m/r;g=glyph(c)
            for sld in g.vals():
                b=sld.rotate(V(0,0,0),V(0,0,1),degrees(ang if low else -ang))
                out.append(b.translate(V(r*sin(ang),(-1 if low else 1)*r*cos(ang),8.2)))
    return out

A=[145,125,105,75,55,35]   # углы клемм 1–6, радиус 22.8
POWER=[(21.2,-8.0),(17.0,-15.1)]
def chord(r,z1,z2,cut=-24.0):
    return rod(r,(0,0,z1),(0,0,z2)).cut(block(-40,40,-60,cut,z1-1,z2+1))
def top():
    s=chord(29.5,16,31)
    s=cq.Workplane(obj=s).faces('>Z').edges().fillet(1.6).val()
    # Поле наклейки и нижняя ступень утоплены на 2 мм; гнёзда винтов обнесены буртиком
    label=join(rod(17.2,(0,0,29),(0,0,32)).cut(block(-30,30,-40,0,28,33)),block(-11,11,-10,.5,29,32))
    wells=[rod(8.2,(x,0,28),(x,0,33)) for x in (-16.8,16.8)]
    label=label.cut(*wells)
    s=s.cut(label)
    s=s.cut(block(-7,10.4,-40,-16.4,29.4,33),block(10.3,14.6,-13.4,-9.9,29,33))
    s=s.cut(rod(3,(0,0,10),(0,0,40)))
    s=join(s,rod(4.7,(0,0,28),(0,0,29.8)).cut(rod(3,(0,0,10),(0,0,40))))
    for x in (-16.5,16.5):s=s.cut(rod(5.5,(x,0,17),(x,0,33)),rod(2.3,(x,0,10),(x,0,20)))
    # Карманы клемм: винт с пластиной внутри, провод заходит с обода
    for a in A:
        p=join(block(18.7,27.2,-3.5,3.5,24,33),block(26,31,-2.4,2.4,26.8,33),block(15.8,19,-2.2,2.2,29,33))
        s=s.cut(spin(p,a))
    s=s.cut(spin(block(16.6,26.4,-1.9,1.9,26.5,33,.8),90))
    for (x,y),a in zip(POWER,(-14,-30)):
        s=s.cut(spin(block(-4.4,4.6,-3.1,3.1,24,33),a).translate(V(x,y,0)),spin(block(3,14,-2.3,2.3,26.8,33),a).translate(V(x,y,0)))
    # Разъём ЖКИ, переключатель аварии, отверстие, выемки под захват у обода
    s=s.cut(block(-25.4,-12.6,-11.4,-5.0,23,33),block(-15.9,-8.1,-20.8,-16.2,28.4,33),rod(.8,(24.1,1.6,24),(24.1,1.6,33)))
    for x in (-1,1):s=s.cut(block(*sorted((x*28.2,x*31)),-3.4,3.4,20,33))
    return s
def base():
    s=chord(29.5,0,16)
    s=cq.Workplane(obj=s).faces('<Z').edges().fillet(2.6).val()
    s=s.cut(chord(27.6,2.4,17,-22.2))
    # Втулки монтажных винтов и центрального канала
    for x,r,b in ((0,4.6,3),(-16.5,4.4,2.3),(16.5,4.4,2.3)):
        s=join(s,rod(r,(x,0,1),(x,0,16)));s=s.cut(rod(b,(x,0,-1),(x,0,17)))
    return s

def pack(name,m,tol,ang):
    if isinstance(m,list):m=cq.Compound.makeCompound(m)
    assert m.isValid() and m.Volume()>0,name
    m.mesh(tol,ang);verts=[];idx=[]
    for f in m.Faces():
        vv,tt=f.tessellate(tol,ang);o=len(verts)
        verts+=[[round(50*c) for c in v.toTuple()] for v in vv];idx+=[o+i for t in tt for i in t]
    assert len(verts)<65536
    data=struct.pack('<%dh'%(3*len(verts)),*[c for v in verts for c in v])+struct.pack('<%dH'%len(idx),*idx)
    b=m.BoundingBox();print(name,'тел',len(m.Solids()),'вершин',len(verts),'треуг.',len(idx)//3,'КБ',round(len(data)*1.34/1024),'габарит',[round(q,1) for q in (b.xmin,b.xmax,b.ymin,b.ymax,b.zmin,b.zmax)])
    return '  %s:[%d,%d,"%s"]'%(name,len(verts),len(idx),base64.b64encode(data).decode())
if __name__=='__main__':
    rows=[pack('housing',housing(),.1,.2),pack('lid',lid(),.08,.16),
      pack('letters',ring_text([('- IN EXPLOSIVE ATMOSPHERE -',21.4,4.5,False,1.0),('KEEP TIGHT WHEN CIRCUIT ALIVE',21.4,4.5,True,1.0),('- WARNING -',14.6,4.2,False,1.0)]),.12,.5),
      pack('top',top(),.08,.2),pack('base',base(),.08,.2)]
    OUT.write_text('// Создаёт tools/bodies/TT644.py: вершины int16 (1/50 мм), индексы uint16\nconst TempBodies = {\n%s,\n};\n'%',\n'.join(rows))
