"""Литые корпуса преобразователей ADL9 и AML9 (CadQuery 2.7+).
Запуск: python3 tools/bodies/A9.py → core/a9/bodies.js (глобал A9Bodies, распаковка LevelParts.cast).
Внешний вид — фотографии приборов на all-pribors.ru; внутренние размеры условные, чертежа корпуса в открытых документах нет.
Оси корпуса: z к экрану, y вверх. Перегородка −1…3 делит корпус: спереди электроника, сзади клеммы.
Горловина датчика входит в отсек электроники (z = NECK), вводы кабеля — в клеммный отсек (z = ENTRY).
"""
from pathlib import Path
from math import radians
import base64,struct
import cadquery as cq
OUT=Path(__file__).resolve().parents[2]/'core'/'a9'/'bodies.js'
V=cq.Vector
NECK,ENTRY=8,-13
PINS=(-5,0,5);PINY=14
def rod(r,a,b):
    v=V(*b)-V(*a);return cq.Solid.makeCylinder(r,v.Length,V(*a),v)
def turned(pts):
    """Тело вращения вокруг Z по точкам (r, z)."""
    return cq.Workplane('XZ').polyline(pts).close().revolve(360,(0,0),(0,1)).val()
def thread(r1,r2,z1,z2,pitch):
    n=int(round((z2-z1)/pitch));p=[]
    for i in range(n):
        z=z1+i*pitch;p+=[(r1,z),(r2,z+pitch*.42),(r2,z+pitch*.58)]
    return p+[(r1,z2)]
def housing(kind):
    s=turned([(0,-30),(25.8,-30),(26.4,-29.4),*thread(26.4,27.2,-29,-23,1.5),(28,-22.4),(28.6,-21),(28.6,14),(28,15.4),*thread(26.4,27.2,16,23.5,1.5),(25.8,24),(0,24)])
    # Горловина датчика: у ADL9 вбок к чувствительному узлу, у AML9 вниз к зонду
    out=(-1,0) if kind=='adl9' else (0,-1);end=36 if kind=='adl9' else 40
    at=lambda d,z:(out[0]*d,out[1]*d,z)
    add=[rod(11,at(0,NECK),at(33,NECK)),rod(9.6,at(0,NECK),at(end,NECK))]
    # Вводы: сверху заглушка, снизу или сбоку кабель
    cable=(0,-1) if kind=='adl9' else (-1,0)
    en=lambda q,d:(q[0]*d,q[1]*d,ENTRY)
    add+=[rod(10,en((0,1),0),en((0,1),35)),rod(10,en(cable,0),en(cable,35))]
    s=s.fuse(*add).clean()
    # Прилив под наружный винт земли
    s=s.fuse(rod(4,(24,-10,-6),(31.2,-13,-6))).clean()
    cut=[turned([(0,3),(22.4,3),(23.4,4),(23.4,25),(0,25)]),turned([(0,-31),(23.4,-31),(23.4,-2),(22.4,-1),(0,-1)]),
         rod(5.4,at(18,NECK),at(end+1,NECK)),rod(7.6,at(end-9,NECK),at(end+1,NECK)),
         rod(7.4,en(cable,18),en(cable,36)),rod(7.4,en((0,1),18),en((0,1),36))]
    cut+=[rod(2,(x,PINY,-2),(x,PINY,4)) for x in PINS]
    s=s.cut(*cut).clean()
    # Горловина — отдельное тело: в разрезе её вскрывает плоскость датчика, а не корпуса
    slab=cq.Workplane('XY').box(40,40,40).val().translate(V(-48.8,0,8) if kind=="adl9" else V(0,-48.8,8))
    main=lambda b:max(b.Solids(),key=lambda q:q.Volume())
    return main(s.cut(slab).clean()),main(s.intersect(slab).clean())
def pack(name,m,tol,ang):
    assert m.isValid() and len(m.Solids())==1,(name,m.isValid(),len(m.Solids()))
    m.mesh(tol,ang);verts=[];idx=[]
    for f in m.Faces():
        vv,tt=f.tessellate(tol,ang);o=len(verts)
        verts+=[[round(50*c) for c in v.toTuple()] for v in vv];idx+=[o+i for t in tt for i in t]
    assert len(verts)<65536
    data=struct.pack('<%dh'%(3*len(verts)),*[c for v in verts for c in v])+struct.pack('<%dH'%len(idx),*idx)
    b=m.BoundingBox();print(name,'вершин',len(verts),'треуг.',len(idx)//3,'КБ',round(len(data)*1.34/1024),'габарит',[round(q,1) for q in (b.xmin,b.xmax,b.ymin,b.ymax,b.zmin,b.zmax)])
    return '  %s:[%d,%d,"%s"]'%(name,len(verts),len(idx),base64.b64encode(data).decode())
if __name__=='__main__':
    rows=[pack(k+n,m,.1,.22) for k in ('adl9','aml9') for n,m in zip(('','Neck'),housing(k))]
    OUT.write_text('// Создаёт tools/bodies/A9.py: вершины int16 (1/50 мм), индексы uint16\nconst A9Bodies = {\n%s,\n};\n'%',\n'.join(rows))
