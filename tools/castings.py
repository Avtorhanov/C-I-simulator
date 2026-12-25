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
shell=Y(178,-22,22).fuse(cq.Solid.makeCone(178,129,116,(0,22,0),(0,1,0)),cq.Solid.makeCone(178,129,116,(0,-22,0),(0,-1,0))).rotate((0,0,0),(0,0,1),90).fuse(X(129,-166,166),Y(72,136,251),Y(64,-228,-134),X(196,-126,-98)).clean()
# Side-entry body: the closure takes the left end with a spigot, the ball leaves through a bore of 139.
full=shell.fuse(X(159,-200.5,-160),X(159,160,200.5)).cut(X(139,-97,97),X(76,-210,210),X(114,-117,117),Y(27,123,270))
save('ball',full.intersect(box(-112,300,-300,300,300)).cut(X(139,-113,-96)))
save('ballCap',full.intersect(box(-300,-112,-300,300,300)).fuse(X(139,-112,-97).cut(X(114,-113,-96))))
save('rack',X(140,-300,300).fuse(box(-130,130,110,157,75),box(-130,130,-157,-110,75),Y(20,-160,-120,-140)).clean().cut(X(122,-310,310),Y(24,-174,174),Y(10,-172,-105,-140)))
save('yoke',rounded(204,182,192,22).cut(rounded(170,148,160,14),Y(24,-110,110),X(23,-122,122)))
save('diaphragm',Y(145,405,469).fuse(cq.Solid.makeCone(106,145,34,(0,371,0),(0,1,0)),X(19,116,161,426)).cut(Y(137,409,480),cq.Solid.makeCone(101,137,28,(0,381,0),(0,1,0)),Y(12,357,396),X(10,110,175,426)))
# FR: supply goes down outside filter. Central return enters the lower seat.
# Outside after the catalogue drawing FR30/31: square flanges on four bolts, round waist, port bosses.
def fr():
    m=slab(-38,38,-29,-20,38,10).fuse(slab(-38,38,20,29,38,10),Y(36,-22,22),X(15,-38,0,-14),X(15,0,38,12),
      cq.Solid.makeCylinder(10,78,(0,4,-39),(0,0,1))).clean()
    return m.cut(Y(26,-38,-5),Y(26,3,36),Y(7,-8,7),X(5,-45,-16,-16),X(5,16,45,13))
save('fr',fr)
def rib(k,n,r1,r2,y1,y2,w):
    return box(r1,r2,y1,y2,w).rotate((0,0,0),(0,1,0),360*k/n)
def bowl():
    m=turned((0,-29),(33,-29),(32,-80),(26,-99),(12,-107),(12,-113),(0,-113)).fuse(slab(-38,38,-37,-29,38,10))
    m=m.fuse(*[rib(k+.5,12,24,34.5,-82,-36,1.6) for k in range(12)]).clean()
    return m.cut(turned((0,-28),(26,-28),(25,-79),(20,-94),(6,-101),(0,-101)),Y(3,-115,-99))
save('frBowl',bowl)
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
    m=turned((0,29),(36,29),(34.5,88),(28,107),(14,114),(11,114),(11,121),(0,121)).fuse(slab(-38,38,29,37,38,10))
    m=m.fuse(*[rib(k+.5,4,28,38.5,36,60,2.2) for k in range(4)]).clean()
    return m.cut(turned((0,28),(29,28),(29,89),(23,101),(8,107),(0,107)),X(3.6,-46,-20,46),Y(4.9,100,125))
save('frCap',frCap)
save('stack',Y(54,31,59).cut(Y(48,27,65),X(4,-63,-41,44.5),Y(1.7,27,65,50.6)))
# ESV-31, 3/2 NC spool valve after the section on p. 6 and parts list on p. 8 of the PDF. Horizontal axis.
# Galleries P -17, A 0, R +17 mm. The pilot drilling leaves P, passes behind port A and returns to the section plane.
def esv():
    m=slab(-42,36,-21,21,24,2.5,'|X')
    return m.cut(X(8.2,-44,37),X(12,-21,-13),X(12,-4,4),X(12,13,21),X(13.5,31,38),
      Y(4.5,8,23,-17),Y(4.5,8,23,17),Y(4.5,-23,-8),Y(6.3,14,23,-17),Y(6.3,14,23,17),Y(6.3,-23,-14),
      *pipe(1.4,(37,-17,0),(10,-17,0),(6,-17,-8.5),(-17,-8,-8.5)))
save('esv',esv)
save('esvPilot',lambda:slab(36,56,-21,21,24,2.5,'|X').fuse(X(4,55,60)).cut(X(13.5,34,50),X(1.4,35,52.7,-17),Y(1.4,-18.4,0,52.7),X(1.4,51.5,62),X(2,49,57,7)))
save('esvBox',lambda:X(24.5,56,108).fuse(Y(19,0,34,84),slab(61,107,32,37,23,5)).clean().cut(X(22,62,110),X(10,54,64),Y(16,0,40,84)))
def term():
    m=slab(61,107,37,42,23,5).fuse(Y(21.5,37,74,84),X(13,84,123,57),*[Y(5.5,37,47,84+a).translate((0,0,b)) for a in (-17.5,17.5) for b in (-17.5,17.5)]).clean()
    return m.cut(Y(18,44,76,84),Y(12,35,46,84),X(9,92,125,57))
save('esvTerm',term)
# Pilot block: two opposed valve seats with a common stem. SUP and OUT drilled from right.
save('pilot',rounded(59,71,44,5,-12.5).cut(Y(16,-44,-28),Y(17,-24,-7),Y(16,-5,9),Y(6,-33,30),Y(24,11,26),X(4,10,35,-36),X(4,10,35,-16),X(4,-36,-8,2)))
save('pilotCover',Y(29,23,43).cut(Y(24,16,38),X(3,-34,-13,32)))
# Vent window in the sliding stem. It remains inside the middle gallery throughout the stroke.
save('pilotStem',Y(5.9,-11.5,15.5).cut(Y(3.3,-14,17),box(0,8,-4.5,8.5,2.8)))
# Sensor mounting bores. Eccentric orifice taps end in the tube, not at its exterior.
save('cdTube',X(50,39,255).cut(X(45,36,264),Y(5,39,54,126)))
save('tank',Y(105,-58,223).cut(Y(102,-61,230),X(26,82,116,-20),X(4,90,116,197)))
save('annubarPipe',X(65,-282.5,282.5).cut(X(60,-284,284),Y(15,48,75)))
for key,l,r,R,t in [('holderC',15,50,68,8),('holderP',19,12.7,32,11)]:
    save(key,X(R,-l,l).cut(X(r,-l-2,l+2),Y(2.6,r-4,R+6,t),Y(2.6,r-4,R+6,-t)))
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
