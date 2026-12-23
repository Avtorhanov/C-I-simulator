"""Тела приборов 3051 с настоящими сверлениями (CadQuery 2.7). Размеры в мм, форма учебная.
Запуск: python3 tools/bodies/<узел>.py → core/instruments/bodies/<узел>.js
Тела целые (не половинки): сечение можно провести любой плоскостью. Среда строится из тех же
сверлений, что вычитаются из тела, поэтому каналы и среда всегда совпадают.
"""
from pathlib import Path
import base64, struct
import cadquery as cq
OUT=Path(__file__).resolve().parents[2]/'core'/'instruments'/'bodies'
V=cq.Vector
def rod(r,a,b):
    """Цилиндр радиуса r от точки a до точки b, торцы плоские."""
    v=V(*b)-V(*a);return cq.Solid.makeCylinder(r,v.Length,V(*a),v)
def ball(r,p):
    return cq.Solid.makeSphere(r,V(0,0,0),V(0,0,1),-90,90).translate(V(*p))
def pipe(r,*pts):
    """Ломаный канал: цилиндры, на поворотах сферы (как встречные сверления)."""
    out=[rod(r,a,b) for a,b in zip(pts,pts[1:])]+[ball(r,p) for p in pts[1:-1]]
    return out[0] if len(out)==1 else out[0].fuse(*out[1:]).clean()
def join(*s):
    return s[0] if len(s)==1 else s[0].fuse(*s[1:]).clean()
def block(x1,x2,y1,y2,z1,z2,r=0,axis='|Y'):
    w=cq.Workplane('XY').box(x2-x1,y2-y1,z2-z1)
    if r: w=w.edges(axis).fillet(r)
    return w.val().translate(V((x1+x2)/2,(y1+y2)/2,(z1+z2)/2))
def hexa(af,y1,y2):
    """Шестигранник с размером под ключ af вдоль +Y."""
    return cq.Workplane('XZ').polygon(6,af/.866).extrude(-(y2-y1)).val().translate(V(0,y1,0))
def turned(*pts):
    """Тело вращения вокруг Y по точкам (r, y)."""
    return cq.Workplane('XY').polyline(list(pts)).close().revolve(360,(0,0),(0,1)).val()
def seat(at,d,face,r=4.0):
    """Гнездо запорного вентиля под kit.needle: at — центр седла, d — ось наружу, face — расстояние от седла до грани корпуса.
    Возвращает (камера, резьба). Обе вычитаются из корпуса, камера ещё и заполнена средой той стороны, куда открывается седло."""
    d=V(*d).normalized();p=V(*at)
    f=lambda k:(p+d*k).toTuple()
    return rod(r,f(0),f(face-9)),rod(7,f(face-9.01),f(face+30))
def save(unit,parts,tol=.12,ang=.22):
    """parts: {имя: тело}. Одно имя — одно или несколько замкнутых тел."""
    rows=[]
    for name,m in parts.items():
        if isinstance(m,(list,tuple)): m=cq.Compound.makeCompound(list(m)) if len(m)>1 else m[0]
        if isinstance(m,cq.Workplane): m=m.val()
        assert m.isValid() and m.Volume()>0,name
        m.mesh(tol,ang);verts=[];idx=[]
        for f in m.Faces():
            vv,tt=f.tessellate(tol,ang);o=len(verts)
            verts+=[[round(50*c) for c in v.toTuple()] for v in vv];idx+=[o+i for t in tt for i in t]
        assert len(verts)<65536 and max(abs(c) for v in verts for c in v)<32767,name
        data=struct.pack('<%dh'%(3*len(verts)),*[c for v in verts for c in v])+struct.pack('<%dH'%len(idx),*idx)
        rows.append('  %s:[%d,%d,"%s"]'%(name,len(verts),len(idx),base64.b64encode(data).decode()))
        print(unit,name,'тел',len(m.Solids()),'вершин',len(verts),'треуг.',len(idx)//3,'КБ',round(len(data)*1.34/1024,1))
    OUT.mkdir(exist_ok=True)
    (OUT/(unit+'.js')).write_text('// Создаёт tools/bodies/%s.py: вершины int16 (1/50 мм), индексы uint16\n(window.RoseBodies??={}).%s={\n%s\n};\n'%(unit,unit,',\n'.join(rows)))
