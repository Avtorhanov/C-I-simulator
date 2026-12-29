"""Generate offline cutaways (CadQuery 2.7). All distances in mm, nominal teaching profiles.
Each casting is a boolean solid, cut at z=0. Mirror the unsectioned half at runtime.
Vertex grid 0.02 mm. Faces duplicate their edges to retain sharp machined shoulders.
Names as arguments rebuild only these parts, the rest is copied: python3 tools/castings.py fr esv
"""
from pathlib import Path
import math, struct, base64, json, re, sys
import cadquery as cq
out=Path(__file__).resolve().parents[1]/'core'/'lab'
parts={}
only=set(sys.argv[1:])
old=dict(re.findall(r'^  (\w+):(\[.*\]),?$',(out/'castings.js').read_text(),re.M)) if only else {}
def box(x1,x2,y1,y2,d):
    return cq.Solid.makeBox(x2-x1,y2-y1,d*2,(x1,y1,-d))
def Y(r,a,b,x=0):
    return cq.Solid.makeCylinder(r,b-a,(x,a,0),(0,1,0))
def X(r,a,b,y=0):
    return cq.Solid.makeCylinder(r,b-a,(a,y,0),(1,0,0))
def orb(r):
    return cq.Solid.makeSphere(r,(0,0,0),(0,0,1),-90,90)
def rounded(x,y,z,r,cy=0,cx=0):
    return cq.Workplane("XY").box(x,y,z).edges('|Z').fillet(r).val().translate((cx,cy,0))
def pipe(r,*pts):
    solids=[]
    for a,b in zip(pts,pts[1:]):
        v=cq.Vector(*b)-cq.Vector(*a);solids+=[cq.Solid.makeCylinder(r,v.Length,a,v),cq.Solid.makeSphere(r,(0,0,0),(0,0,1),-90,90).translate(b)]
    return solids
def slab(x1,x2,y1,y2,d,r,axis='|Y'):
    return cq.Workplane('XY').box(x2-x1,y2-y1,2*d).edges(axis).fillet(r).val().translate(((x1+x2)/2,(y1+y2)/2,0))
def turned(*pts):
    return cq.Workplane('XY').polyline(list(pts)).close().revolve(360,(0,0),(0,1)).val()
def smooth(*pts):
    # Точка из четырёх чисел (mx, my, x, y) — дуга через середину: одна грань, гладкие нормали.
    w=cq.Workplane('XY').moveTo(*pts[0])
    for q in pts[1:]: w=w.threePointArc(q[:2],q[2:]) if len(q)==4 else w.lineTo(*q)
    return w.close().revolve(360,(0,0),(0,1)).val()
def round_out(cx,cy,r,a,b):
    # Дуга с центром (cx, cy) от угла a к b, градусы.
    c=lambda d:(cx+r*math.cos(math.radians(d)),cy+r*math.sin(math.radians(d)))
    return (*c((a+b)/2),*c(b))
def save(name,m,tol=.24):
    if only and name not in only and name in old:
        parts[name]=json.loads(old[name]);return
    if not isinstance(m,cq.Shape): m=m()
    geo=m.intersect(box(-850,850,-850,850,900).translate((0,0,-900))).clean()
    assert len(geo.Solids())==1, (name,len(geo.Solids()))
    assert geo.isValid() and len(geo.Solids())==1,(name,len(geo.Solids()))
    # Tessellate as one solid to share edge sampling across face boundaries
    geo.mesh(tol,.24)
    verts=[]; shell=[]; caps=[]
    for f in geo.Faces():
        vv,tt=f.tessellate(tol,.24)
        cap=all(abs(v.z)<.00001 for v in vv)
        offset=len(verts)
        for v in vv:
            verts.append([round(50*a) for a in v.toTuple()])
        for t in tt:
            (caps if cap else shell).extend([offset+i for i in t])
    print('mesh',name,len(verts),max(max(a) for a in verts),flush=True)
    data=[n for v in verts for n in v]+shell+caps
    parts[name]=[len(verts),len(shell),base64.b64encode(struct.pack('<%dh'%len(data),*data)).decode()]
    print(name,len(verts),len(shell)//3,len(caps)//3,len(parts[name][2]),flush=True)
# Globe valve. Chamber split by an S-shaped web, independent axial throat and packing bore.
# Body and bonnet part at y = 100, so the bonnet lifts off its own flange.
outer=orb(94).fuse(X(52,-128,128),Y(54,48,82),Y(75,82,100)).clean()
inside=orb(78).fuse(X(41,-140,140),Y(38,35,110)).clean()
left=box(-165,-51,-125,100,120).fuse(box(-140,46,-111,-12,110)).clean()
right=box(51,165,-125,100,120).fuse(box(-46,140,0,111,110)).clean()
save('globe',outer.cut(inside.intersect(left),inside.intersect(right),Y(34,-14,2)))
# Valve and actuator bearing bores. Holes do not stop in the flanges.
save('butterfly',X(184,-52,52).fuse(Y(57,156,251)).cut(X(150,-54,54),Y(23,-155,260)))
shell=Y(178,-22,22).fuse(cq.Solid.makeCone(178,129,116,(0,22,0),(0,1,0)),cq.Solid.makeCone(178,129,116,(0,-22,0),(0,-1,0))).rotate((0,0,0),(0,0,1),90).fuse(X(129,-166,166),Y(72,136,251),Y(64,-228,-134)).clean()
# Side-entry body: the left end screws into the body, the joint is flush outside. The ball leaves through the bore of 139.
full=shell.fuse(X(159,-200.5,-160),X(159,160,200.5)).cut(X(139,-97,97),X(76,-210,210),X(114,-117,117),Y(27,123,270))
save('ball',full.intersect(box(-97,300,-300,300,300)).cut(X(143,-98,-88)))
save('ballCap',full.intersect(box(-300,-97,-300,300,300)).fuse(X(143,-97.5,-88).cut(X(139,-97,-87),X(114,-99,-96))))
save('rack',X(140,-300,300).fuse(box(-130,130,110,157,75),box(-130,130,-157,-110,75),Y(20,-160,-120,-140)).clean().cut(X(122,-310,310),Y(24,-174,174),Y(10,-172,-105,-140)))
save('yoke',rounded(204,182,192,22).cut(rounded(170,148,160,14),Y(24,-110,110),X(23,-122,122)))
def pan(d,top):
    # Straight wall, round shoulder of 34 mm, flat bottom on the yoke.
    r=145-d;q=34-d
    return smooth((0,371+d),(r-q,371+d),round_out(r-q,371+d+q,q,-90,0),(r,top),(0,top))
save('diaphragm',pan(0,469).fuse(X(19,116,161,426)).cut(pan(8,480),Y(12,357,396),X(10,110,175,426)))
# Cast yoke: wide legs lean in to a small ring on the bonnet neck, round window between them.
def lvYoke():
    out=cq.Workplane('XY').polyline([(-104,372),(-110,352),(-110,236),(-58,163),(58,163),(110,236),(110,352),(104,372)]).close().extrude(29,both=True).edges('|Z').fillet(9).val()
    win=cq.Workplane('XY').polyline([(-82,343),(-82,240),(-42,184),(42,184),(82,240),(82,343)]).close().extrude(40,both=True).edges('|Z').fillet(14).val()
    side=cq.Workplane('ZY').polyline([(-29,372),(-29,250),(-22,163),(22,163),(29,250),(29,372)]).close().extrude(120,both=True).val()
    m=out.cut(win).intersect(side)
    return m.fuse(Y(104,350,374),Y(57,161,177)).clean().cut(Y(20,340,380),Y(17,150,190))
save('lvYoke',lvYoke)
# FR31 after photos of the real part: SUP and OUT on one axis (y = 0), square lower block with pads for the
# gauge port and two mounting holes, round waist between four bolt columns. 86 x 254 mm with the knob.
# Inside, SUP drops past the web to the filter bowl, OUT climbs to the chamber under the diaphragm.
def Z(r,x,y,a,b):
    return cq.Solid.makeCylinder(r,b-a,(x,y,a),(0,0,1))
def both(r,x,y,a,b):
    return [Z(r,x,y,a,b),Z(r,x,y,-b,-a)]
def ears(y1,y2,r=7.5,at=33.5):
    return [Y(r,y1,y2).translate((x,0,z)) for x in (-at,at) for z in (-at,at)]
def fr():
    m=slab(-43,43,-25,-3,39,5).fuse(slab(-43,43,-25,-19,43,6),Y(37.5,-5,24),slab(-38,38,20,24,38,7),*ears(-4,24),
      *[box(a,b,-25,-8.5,43) for a,b in ((-43,-21),(21,43))],*[Z(7.5,k*28.5,-8.5,-43,43) for k in (-1,1)],
      box(0,19,-25,-2.5,43.6),Z(9.5,9.5,-2.5,-43.6,43.6),
      cq.Workplane('XY').box(88,43,38).edges('|X').fillet(5).val().translate((0,-3.5,0))).clean()
    # Vertical corners of the lower block.
    m=m.intersect(slab(-44,44,-25,24,44,6))
    return m.cut(Y(26,-34,-5),Y(26,3,32),Y(7,-8,7),X(9,-50,-29.5),X(9,29.5,50),pipe(4.5,(-31,0,0),(-21,-14,0))[0],pipe(4.5,(31,0,0),(19,11,0))[0],
      *[c for k in (-1,1) for c in both(3.4,k*28.5,-8.5,30,46)],*both(4.6,9.5,-2.5,32,46))
save('fr',fr,.1)
def rib(k,n,r1,r2,y1,y2,w):
    return box(r1,r2,y1,y2,w).rotate((0,0,0),(0,1,0),360*k/n)
def bowl():
    # Eight flat raised panels run down the cup and end above its rounded bottom.
    cup=[(0,-26),(33,-26),(33,-36),(31.8,-76),round_out(19.8,-76,12,0,-90),(0,-88)]
    skin=turned((0,-26),(35.6,-26),(35.4,-36),(34,-75),(33,-80),(30,-82),(0,-82))
    m=smooth(*cup).fuse(slab(-43,43,-33,-25,43,6),*ears(-35.5,-25),Y(7,-96,-86),*[rib(k+.5,8,10,40,-82,-30,6.2).intersect(skin) for k in range(8)]).clean()
    return m.cut(turned((0,-24),(27,-24),(26.6,-73),(24,-79),(17,-83),(0,-83)),Y(3,-100,-80))
save('frBowl',bowl,.1)
# AVB: narrow bar-shaped body under a round flange, SUP and OUT on one axis (photos of the real part).
# SUP feeds the chamber under the spring-loaded poppet, OUT climbs to the chamber above the seat.
# The bypass drilling joins OUT from above.
def avb():
    side=cq.Workplane('XY').polyline([(-53,24),(-53,-20),(-49,-22),(-34,-22),(-20,-28),(20,-28),(34,-22),(49,-22),(53,-20),(53,24)]).close().extrude(30,both=True)
    half=[(-53,15),(-44,15),(-33,14),(-20,19),(0,22),(20,19),(33,14),(44,15),(53,15)]
    plan=cq.Workplane('XZ').moveTo(*half[0]).spline(half[1:],includeCurrent=True).lineTo(53,-15).spline([(x,-z) for x,z in half[-2::-1]],includeCurrent=True).close().extrude(40,both=True)
    bar=side.intersect(plan).val()
    m=bar.fuse(turned((0,22),(53.2,22),(54,22.8),(54,31),(0,31)),Y(19,-31,24),*[slab(x-6,x+6,-23.6,-18,11,2) for x in (-42,42)]).clean()
    return m.cut(Y(15,-35,-6),Y(17,3,28),Y(34,26,40),Y(9,-9,4),X(6,-60,-12,-8),*pipe(6,(60,-8,0),(33,-8,0),(17,9,0)),Y(1.7,-8,33,50.3))
save('avb',avb,.04)
def avbCap():
    # Cast lid: hexagonal SIG boss, web to the sensitivity screw, screw seats open to the rim.
    hexa=cq.Workplane('XZ').polygon(6,48).extrude(-14).val().translate((0,67,0))
    end=box(37,60,67,85,9).intersect(Y(53.6,60,90))
    m=turned((0,59),(54,59),(54,67),(53,68),(0,68)).fuse(hexa,box(0,44,67,81,7.5),end).clean()
    seats=[]
    for k in range(6):
        seats.append(cq.Workplane('XZ').center(56,0).slot2D(32.8,12.8).extrude(-4).val().translate((0,66,0)).rotate(cq.Vector(0,0,0),cq.Vector(0,1,0),30+60*k))
    return m.cut(*seats).cut(Y(48,52,63.5),Y(5,60,95),X(1.7,0,50.3,72),Y(1.7,57,72,50.3),Y(2.6,72,95,44))
save('avbCap',avbCap)
# Forged elbow of the SIG line: arms down and to +x, one bore.
save('elbow',lambda:slab(-7,8,-8,7,7,2.5,'|Z').fuse(Y(6,-14,0),X(6,0,14)).clean().cut(Y(3.4,-16,0),X(3.4,0,16),orb(3.4)))
# Diaphragm stack, outlet to atmosphere via hollow pusher between diaphragms.
# The relief valve vents from the centre hole into the spring housing.
def frCap():
    # Deep drawn-looking dome with a rounded shoulder, step ring and four raised bolt ears.
    dome=[(0,26),(34.5,26),(34.5,34),(33.5,35),(29.6,35.6),(29,38),(27.4,86)]+[round_out(18.4,86,9,0,90)]+[(10,95),(10,99.8),(9.3,100.5),(0,100.5)]
    m=smooth(*dome).fuse(slab(-38,38,26,31,38,7),*ears(26,37)).clean()
    return m.cut(turned((0,25),(28,25),(28,32),(25.2,34),(23.8,84),(17,91),(0,91)),X(2,15,45,46),Y(4.9,85,105))
save('frCap',frCap,.1)
save('stack',Y(54,31,59).cut(Y(48,27,65),X(4,-63,-41,44.5),Y(1.7,27,65,50.6)))
# ESV-31, 3/2 NC spool valve after the section on p. 6 and parts list on p. 8 of the PDF. Horizontal axis.
# Galleries P -17, A 0, R +17 mm. The pilot drilling leaves P, passes behind port A and returns to the section plane.
# Outside after photos of the cast body: two square end blocks, slim waist, round port bosses, lugs with side holes.
def endblock(x1,x2):
    return cq.Workplane('XY').box(x2-x1,42,48).edges('|X').fillet(2.5).faces('<X or >X').edges().chamfer(.45).val().translate(((x1+x2)/2,0,0))
def lugs(r,a,b):
    return [c for x,y in ((20,14),(-23,14)) for c in both(r,x,y,a,b)]
def esv():
    m=endblock(23,36).fuse(endblock(-42,-28),slab(-30,25,-15.5,15.5,17,3,'|X'),slab(-14,25,-19.6,-8,12,2,'|X'),
      box(-30,25,-6,6,20.5),Y(10.5,0,21.6,-17),Y(10.5,0,21.6,17),Y(10.5,-21.6,0),*lugs(5.6,8,24)).clean()
    return m.cut(*lugs(2.6,15,26),X(8.2,-44,37),X(12,-21,-13),X(12,-4,4),X(12,13,21),X(13.5,31,38),
      Y(4.5,8,23,-17),Y(4.5,8,23,17),Y(4.5,-23,-8),Y(6.3,14,23,-17),Y(6.3,14,23,17),Y(6.3,-23,-14),
      *pipe(1.4,(37,-17,0),(10,-17,0),(6,-17,-8.5),(-17,-8,-8.5)))
save('esv',esv,.1)
save('esvPilot',lambda:endblock(36,56).fuse(X(4,55,60)).cut(X(13.5,34,50),X(1.4,35,52.7,-17),Y(1.4,-18.4,0,52.7),X(1.4,51.5,62),X(2,49,57,7)))
def lobes(y1,y2):
    return slab(64,104,y1,y2,20,3).fuse(*[Y(5.6,y1,y2,84+a).translate((0,0,b)) for a in (-17.5,17.5) for b in (-17.5,17.5)],Y(21.5,y1,y2,84)).clean()
save('esvBox',lambda:X(24.5,56,108).fuse(Y(20.5,0,34,84),lobes(32,36.7)).clean().cut(X(22,62,110),X(10,54,64),Y(16,0,40,84)),.12)
def term():
    m=lobes(37,42).fuse(Y(21.5,37,74,84),X(13,84,123,57),*[Y(5.5,37,47,84+a).translate((0,0,b)) for a in (-17.5,17.5) for b in (-17.5,17.5)]).clean()
    return m.cut(Y(18,44,76,84),Y(12,35,46,84),X(9,92,125,57))
save('esvTerm',term,.12)
# Pilot block: two opposed valve seats with a common stem. SUP and OUT drilled from right.
save('pilot',rounded(59,71,44,5,-12.5).cut(Y(16,-44,-28),Y(17,-24,-7),Y(16,-5,9),Y(6,-33,30),Y(24,11,26),X(4,10,35,-36),X(4,10,35,-16),X(4,-36,-8,2)))
save('pilotCover',Y(29,23,43).cut(Y(24,16,38),X(3,-34,-13,32)))
# Vent window in the sliding stem. It remains inside the middle gallery throughout the stroke.
save('pilotStem',Y(5.9,-11.5,15.5).cut(Y(3.3,-14,17),box(0,8,-4.5,8.5,2.8)))
# Sensor mounting bores. Eccentric orifice taps end in the tube, not at its exterior.
save('tank',Y(105,-58,223).cut(Y(102,-61,230),X(26,82,116,-20),X(4,90,116,197)))
# Actual hollow take-off probe with a pair of passages and five sampling levels.
probe=box(-9,-3,-60,60,11.5).fuse(box(-3,12,-60,60,3)).clean()
for x,sg in [(-5.8,-1),(5,1)]:
    probe=probe.cut(Y(2.2,-55,63,x))
    for j in range(-2,3):
        probe=probe.cut(X(1.45,*sorted((x,x+sg*9)),j*21))
save('probe',probe)
# Continuous, stepped bores avoid coincident tube, flange and gasket faces.
for key,L,neck,r,f,F in [('globePipe',314,128,41,153,89),('discPipe',465,52,150,77,215)]:
    blank=X(r+9,neck,L-18).fuse(X(r+14,L-18,L),X(F,neck,f-1),X(F-12,f-1,f+1),X(F,f+1,f+25))
    save(key,blank.cut(X(r,neck-6,L+5)))
save('ballTail',X(84,206,620).fuse(X(108,200.5,203.5),X(159,203.5,238),X(96,238,272)).cut(X(76,163,625)))
save('bonnet',Y(68,100,101).fuse(Y(75,101,119),Y(43,119,160)).cut(Y(38,74,101),Y(12,99,172)))
# Signal connection and bypass Tee with both legs open in the plane of section.
save('bypass',Y(8,82,116).fuse(X(3.5,0,85,106),Y(3.5,11,109.5,85),X(8.6,67,121,11)).cut(
    Y(5,79,119),X(2,-1,87,106),Y(2,8,107,85),X(6,66,125,11)))
# ASD enclosure: cable entries left, SUP and OUT to the gauge block right, vent below, Auto/Manual screw above.
def rim():
    # Проём со срезанными углами: в углах литья остаётся место под винты крышки.
    hole=cq.Workplane('XY').box(186,101.6,124).edges('|Z').chamfer(14.1).edges('|Z').fillet(1.6).val()
    return rounded(198,112.8,78,5).cut(hole,Y(7,-66,-48,20),Y(4.2,48,66,52),*[X(10.6,-110,-84,k) for k in (-22,22)],*[X(8.2,84,110,k) for k in (-33,-13)])
save('asdRim',rim)
def asdBlock():
    m=slab(102,126,-49,49,15,5,'|X').fuse(*[X(12,112,140,k) for k in (32,0,-33)]).clean()
    return m.cut(X(4,100,142,-33),X(4,100,110,-13),*pipe(4,(110,-13,0),(110,32,0),(142,32,0)),*[X(6.6,128,142,k) for k in (32,0,-33)],X(4,120,130,0))
save('asdBlock',asdBlock)
# Limit switch box, hollow, with a lid for the beacon dome.
# Illustrative rain guard with ten radial inlet bores.
guard=cq.Workplane('XY').polyline([(30,-106),(35,-106),(35,-148),(29,-148),(29,-161),(20,-171.5),(12,-171.5),(12,-167),(24,-159),(24,-144),(30,-144)]).close().revolve(360,(0,0),(0,1)).val()
save('guard',guard.cut(*[X(4,25,41,-137).rotate((0,0,0),(0,1,0),36*i) for i in range(10)]))
save('angle',orb(36).fuse(X(20,-86,86),Y(18,12,53).rotate((0,0,0),(0,0,1),43)).cut(
   X(13,-91,-20),X(13,20,91),Y(6,10,62).rotate((0,0,0),(0,0,1),43),
   orb(30).intersect(box(-60,60,-40,-4,40).rotate((0,0,0),(0,0,1),43)),
   orb(30).intersect(box(-60,60,0,40,40).rotate((0,0,0),(0,0,1),43)),Y(10,-10,5).rotate((0,0,0),(0,0,1),43)))
(out/'castings.js').write_text('// Generated by tools/castings.py · vertices, outer indices, packed data\nwindow.CICastings={\n'+',\n'.join('  '+k+':'+json.dumps(v) for k,v in parts.items())+'\n};\n')
