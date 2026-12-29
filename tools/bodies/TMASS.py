"""Тела теплового расходомера t-mass I 300 (CadQuery 2.7+): корпус, две крышки, держатель дисплея, крышка клемм, наконечник датчика.
Запуск: python3 tools/bodies/TMASS.py → core/flow/bodies.js (глобал FlowBodies, распаковка в core/flow/parts.js).
Форма — РЭ BA01993D, рисунки на с. 14, 38–39, 133 и фото на обложке. Размеры сняты с рисунков в масштабе крышки Ø131: условно.
Оси: x вправо (отсек электроники), y вверх, z к зрителю (клеммный отсек с дисплеем). Начало — пересечение осей двух отсеков.
"""
from pathlib import Path
from math import sin,cos,radians
import cadquery as cq
from TT644 import rod,block,join,thread,pack,V
OUT=Path(__file__).resolve().parents[2]/'core'/'flow'/'bodies.js'
FRONT=109.0   # торец под крышку клеммного отсека, z
SIDE=70.0     # торец под крышку отсека электроники, x
def turned(pts): return cq.Workplane('XZ').polyline(pts).close().revolve(360,(0,0),(0,1)).val()
def toX(s): return s.rotate(V(0,0,0),V(0,1,0),90)      # ось z → x
def down(s): return s.rotate(V(0,0,0),V(1,0,0),90)     # ось z → −y
def spin(s,a,c=(0,0,0),n=(0,0,1)): return s.rotate(V(*c),V(*[p+q for p,q in zip(c,n)]),a)

def housing():
    # Вид сбоку: купол сзади, прямая спина, низ под ворот; вид спереди: круглый верх и плоские бока
    side=(cq.Workplane('YZ').moveTo(-92,-55).lineTo(0,-66).threePointArc((66*.7071,-66*.7071),(66,0)).lineTo(64,70).lineTo(-56,70).lineTo(-66,52).lineTo(-92,52).close().extrude(130).val().translate(V(-62,0,0)))
    front=(cq.Workplane('XY').moveTo(-60,0).threePointArc((0,66),(62,0)).lineTo(57,-92).lineTo(-57,-92).close().extrude(140).val().translate(V(0,0,-70)))
    core=side.intersect(front)
    core=join(core,rod(63.5,(0,0,20),(0,0,FRONT-6)),rod(64,(20,0,0),(SIDE-5,0,0)))
    # Фланцы под крышки
    core=join(core,rod(65.5,(0,0,FRONT-6),(0,0,FRONT)),rod(65.5,(SIDE-5,0,0),(SIDE,0,0)))
    # Плоская стенка вводов слева и приливы под ними
    core=join(core,block(-66,-20,-52,56,57,96,6,'|X'))
    try: core=cq.Workplane(obj=core).edges(cq.selectors.BoxSelector((-80,-91,-80),(60,40,52))).fillet(5).val()
    except Exception as e: print('без скругления',e)
    # Ворот: конус с четырьмя нишами под болты
    neck=down(turned([(0,90),(52,90),(52,97),(39,116),(39,118),(0,118)]))
    for a in (45,135,225,315):
        neck=neck.cut(spin(block(39,60,-117,-99,-6,6,2,'|X'),a,n=(0,1,0)))
    core=join(core,neck)
    # Ниша на боку
    niche=cq.Workplane('YZ').ellipse(17,34).extrude(16).val().translate(V(-72,3,24)).intersect(block(-80,-50,-20,26,-20,50))
    core=core.cut(niche)
    # Прилив зажима крышки снизу
    core=join(core,block(-9,9,-75,-60,92,107,2,'|Z'))
    # Полости
    core=core.cut(rod(57,(0,0,60),(0,0,FRONT+1)),toX(turned([(0,-46),(54,-46),(56,-44),(56,SIDE+1),(0,SIDE+1)])))
    core=core.cut(turned([*thread(57,59.4,FRONT-17,FRONT-2,2.5),(59.4,FRONT+1),(0,FRONT+1),(0,FRONT-17)]),
                  toX(turned([*thread(56,58.4,SIDE-17,SIDE-2,2.5),(58.4,SIDE+1),(0,SIDE+1),(0,SIDE-17)])))
    core=join(core,block(-46,46,-46,46,56,60).intersect(rod(57,(0,0,50),(0,0,70)))).cut(block(16,38,-12,14,50,62,2,'|Z'))
    core=core.cut(rod(7,(0,-120,0),(0,-40,0)))
    for y in (38,2,-34): core=core.cut(rod(9.3,(-80,y,77),(-40,y,77)),rod(10.2,(-80,y,77),(-52,y,77)))
    core=core.cut(rod(2.2,(-80,-58,77),(-50,-58,77)),rod(2,(0,-68,88),(0,-68,120)))
    return core

def cap(glass):
    """Крышка: ребристая юбка, шесть приливов по краю. z = 0 — стык, вперёд — z > 0."""
    r=43 if glass else 0
    out=[(r,40),(46,40),(47.5,38.6),(50,38.6),(57,41),(62.4,37),(64.6,30),(65.5,5),(65.5,0),(59,0),*[(q,-z) for q,z in thread(56.4,58.9,1.5,14,2.5)],(56,-15),(53,-15)]
    s=turned(out+([(53,28),(47,33),(47,35.5),(43,35.5)] if glass else [(53,28),(47,34),(0,34)]))
    # Приливы под рычаг: шесть вырезов по торцу и рифление юбки
    for i in range(6): s=s.cut(spin(block(50.5,70,-7,7,35.2,45),60*i+30))
    for i in range(48):
        if i%8 in (0,): continue
        s=s.cut(spin(block(63.4,70,-1.1,1.1,9,31),7.5*i))
    return s

def holder():
    """Держатель дисплея: чашка Ø106 с двумя защёлками сверху и снизу. z = 0 — лицо экрана."""
    s=turned([(0,-26),(47,-26),(50,-24),(50,-7),(53,-6),(53,-1),(50.5,0),(0,0)])
    s=s.cut(turned([(0,-24),(46,-24),(48,-22),(48,-4),(0,-4)]))
    s=s.cut(block(-31,31,-8,27,-5,1,1.5,'|Z'))
    for i in range(24): s=s.cut(spin(block(52,55,-1.6,1.6,-7,1),15*i+7.5))
    for k in (1,-1):
        s=join(s,block(-7,7,*sorted((k*49,k*55.5)),-20,2,1,'|Z'),block(-7,7,*sorted((k*51,k*55.5)),2,4.4))
    return s

def flap():
    """Крышка клемм с наклейкой: петля справа. Угол повторяет круг отсека."""
    s=block(-47,-1,-44,46,0,25,3,'|Z').intersect(rod(52,(0,0,-1),(0,0,40)))
    s=s.cut(block(-46,-3,-60,44,-1,22.8).intersect(rod(50.4,(0,0,-2),(0,0,23))))
    s=s.cut(block(-60,-2,-6.4,-5.4,24,27))
    s=s.cut(block(-60,-40,-10,46,-1,17))                    # проход жил от вводов
    s=join(s,rod(2.4,(-1,20,2.4),(-1,34,2.4)),rod(2.4,(-1,-32,2.4),(-1,-18,2.4)))
    return s

def tip():
    """Наконечник: втулка и клетка с двумя окнами. y = 0 — низ клетки, вверх — к трубке."""
    s=join(rod(9,(0,0,0),(0,44,0)),rod(10.4,(0,33,0),(0,44,0)))
    s=s.cut(rod(6.6,(0,5,0),(0,32,0)))
    s=s.cut(block(-12,12,7,30,-5,5,0))                     # сквозное окно вдоль потока
    s=s.cut(block(-4.6,4.6,14,30,-12,12))                   # боковые щели
    s=s.cut(block(-12,-7.2,-1,2.5,-12,12),block(7.2,12,-1,2.5,-12,12))
    for y in (30.6,): s=join(s,rod(8,(0,y,0),(0,y+3,0)))
    s=s.cut(rod(4.4,(0,33,0),(0,50,0)))
    for x in (-3.2,3.2): s=s.cut(rod(1.6,(x,29,0),(x,36,0)))
    return s

if __name__=='__main__':
    rows=[pack('housing',housing(),.1,.2),pack('capGlass',cap(True),.12,.25),pack('capBlind',cap(False),.12,.25),pack('holder',holder(),.1,.22),pack('flap',flap(),.1,.25),pack('tip',tip(),.05,.2)]
    OUT.write_text('// Создаёт tools/bodies/TMASS.py: вершины int16 (1/50 мм), индексы uint16\nconst FlowBodies = {\n%s,\n};\n'%',\n'.join(rows))
