"""Корпус электроники ТЭКФЛЕКС: двухкамерный, с отверстием под кабель зонда (CadQuery 2.7+).
Запуск: python3 tools/bodies/TEKFLEX.py → core/level/bodies.js (глобал LevelBodies, распаковка LevelParts.cast).
Наружная форма — рисунки РЭ, внутренние размеры условные. Ось корпуса z: спереди электроника, сзади клеммы, y вверх.
"""
from pathlib import Path
from A9 import cq,V,rod,turned,pack
OUT=Path(__file__).resolve().parents[2]/'core'/'level'/'bodies.js'
def housing():
    s=turned([(0,-34),(41.4,-34),(42,-33.4),(42,33.4),(41.4,34),(0,34)])
    s=s.fuse(rod(17,(0,-36,0),(0,-49,0))).clean()
    cut=[turned([(0,1),(36,1),(37,2),(37,35),(0,35)]),turned([(0,-35),(37,-35),(37,-6),(36,-5),(0,-5)]),
         # Кабель зонда входит в отсек электроники
         rod(4,(0,-33,6.4),(0,-46,6.4)),rod(11,(0,-44,0),(0,-50,0)),
         *[rod(7,(33*n,-2,-20),(44*n,-2,-20)) for n in (-1,1)],
         *[rod(2,(x,26,-7),(x,26,3)) for x in (-6,0,6)]]
    return s.cut(*cut).clean()
if __name__=='__main__':
    OUT.write_text('// Создаёт tools/bodies/TEKFLEX.py: вершины int16 (1/50 мм), индексы uint16\nconst LevelBodies = {\n%s,\n};\n'%pack('tekflex',housing(),.1,.22))
