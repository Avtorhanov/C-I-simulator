"""Generate offline cutaways (CadQuery 2.7). All distances in mm, nominal teaching profiles.
Each casting is a boolean solid, cut at z=0. Mirror the unsectioned half at runtime.
Vertex grid 0.02 mm. Faces duplicate their edges to retain sharp machined shoulders.
"""
from pathlib import Path
import math, struct, base64, json
import cadquery as cq
out=Path(__file__).resolve().parents[1]/'core'/'lab'
parts={}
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
def save(name,m):
    geo=m.intersect(box(-850,850,-850,850,900).translate((0,0,-900))).clean()
    assert len(geo.Solids())==1, (name,len(geo.Solids()))
    assert geo.isValid() and len(geo.Solids())==1,(name,len(geo.Solids()))
    # Tessellate as one solid to share edge sampling across face boundaries
    geo.mesh(.24,.24)
    verts=[]; shell=[]; caps=[]
    for f in geo.Faces():
        vv,tt=f.tessellate(.24,.24)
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
outer=orb(94).fuse(X(52,-128,128),Y(54,48,82)).clean()
inside=orb(78).fuse(X(41,-140,140),Y(38,35,110)).clean()
left=box(-165,-51,-125,100,120).fuse(box(-140,46,-111,-12,110)).clean()
right=box(51,165,-125,100,120).fuse(box(-46,140,0,111,110)).clean()
save('globe',outer.cut(inside.intersect(left),inside.intersect(right),Y(34,-14,2)))
# Valve and actuator bearing bores. Holes do not stop in the flanges.
save('butterfly',X(184,-52,52).fuse(Y(57,156,251)).cut(X(150,-54,54),Y(23,-155,260)))
shell=Y(178,-22,22).fuse(cq.Solid.makeCone(178,129,116,(0,22,0),(0,1,0)),cq.Solid.makeCone(178,129,116,(0,-22,0),(0,-1,0))).rotate((0,0,0),(0,0,1),90).fuse(X(129,-166,166),Y(72,136,251),Y(64,-228,-134),X(196,-126,-98)).clean()
save('ball',shell.cut(X(139,-97,97),X(76,-186,186),X(114,-117,117),Y(27,123,270)))
save('rack',X(140,-300,300).fuse(box(-130,130,110,157,75),box(-130,130,-157,-110,75),Y(36,-145,145,-78)).cut(X(122,-310,310),Y(24,-174,174),Y(10,-172,-105,-78)))
save('yoke',rounded(204,182,192,22).cut(rounded(170,148,160,14),Y(24,-110,110),X(23,-122,122)))
save('diaphragm',Y(145,405,469).fuse(cq.Solid.makeCone(106,145,34,(0,371,0),(0,1,0)),X(19,116,161,426)).cut(Y(137,409,480),cq.Solid.makeCone(101,137,28,(0,381,0),(0,1,0)),Y(12,357,396),X(10,110,175,426)))
# FR: supply goes down outside filter. Central return enters the lower seat.
save('fr',rounded(76,58,66,7).cut(Y(26,-38,-5),Y(26,3,36),Y(7,-8,7),X(5,-45,-16,-16),X(5,16,45,13)))
# AVB: lower annulus under spring-loaded poppet and upper chamber.
save('avb',rounded(104,62,82,8).cut(Y(31,-35,-6),Y(34,0,40),Y(9,-9,4),X(6,-60,-20,-17),X(6,23,60,11)))
# Diaphragm stack, outlet to atmosphere via hollow pusher between diaphragms.
# The relief valve vents from the centre hole into the spring housing.
bell=cq.Workplane("XY").polyline([(29,29),(33,29),(33,92),(27,108),(13,116),(5,116),(5,109),(22,101),(29,92)]).close().revolve(360,(0,0),(0,1)).val()
save('frCap',bell.cut(X(3.6,-38,-20,46)))
save('stack',Y(54,31,67).cut(Y(48,27,73),X(4,-63,-41,49)))
# NC 3/2. Supply at left, delivery at right, exhaust at upper left.
save('esv',rounded(56,58,46,5).cut(Y(15,-24,-10),Y(16,-6,6),Y(15,10,23),Y(6,-15,28),Y(9,21,32),X(4,-32,-9,-17),X(4,8,33,0),X(4,-33,-8,16)))
# Pilot block: two opposed valve seats with a common stem. SUP and OUT drilled from right.
save('pilot',rounded(59,71,44,5,-12.5).cut(Y(16,-44,-28),Y(17,-24,-7),Y(16,-5,9),Y(6,-33,30),Y(24,11,26),X(4,10,35,-36),X(4,10,35,-16),X(4,8,36,2)))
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
save('ballTail',X(84,166,620).fuse(X(159,166,200.5),X(108,200.5,203.5),X(159,203.5,238),X(96,238,272)).cut(X(76,163,625)))
save('bonnet',Y(75,82,100).fuse(Y(68,100,101),Y(75,101,119),Y(43,119,160)).cut(Y(38,74,101),Y(12,99,172)))
# Signal connection and bypass Tee with both legs open in the plane of section.
save('bypass',Y(8,82,116).fuse(X(3.5,0,85,106),Y(3.5,11,109.5,85),X(8.6,67,121,11)).cut(
    Y(5,79,119),X(2,-1,87,106),Y(2,8,107,85),X(6,66,125,11)))
# ASD enclosure penetrations for three right-side pneumatic ports, and shaft.
cover=rounded(200,121,78,8).cut(rounded(186,107,124,4))
save('asdRim',cover.cut(Y(14.2,-66,-48,-29),*[X(10.3,88,110,k) for k in [-33,-13,5]]))
# Illustrative rain guard with ten radial inlet bores.
guard=cq.Workplane('XY').polyline([(30,-106),(35,-106),(35,-148),(29,-148),(29,-161),(20,-171.5),(12,-171.5),(12,-167),(24,-159),(24,-144),(30,-144)]).close().revolve(360,(0,0),(0,1)).val()
save('guard',guard.cut(*[X(4,25,41,-137).rotate((0,0,0),(0,1,0),36*i) for i in range(10)]))
save('angle',orb(36).fuse(X(20,-86,86),Y(18,12,53).rotate((0,0,0),(0,0,1),43)).cut(
   X(13,-91,-20),X(13,20,91),Y(6,10,62).rotate((0,0,0),(0,0,1),43),
   orb(30).intersect(box(-60,60,-40,-4,40).rotate((0,0,0),(0,0,1),43)),
   orb(30).intersect(box(-60,60,0,40,40).rotate((0,0,0),(0,0,1),43)),Y(10,-10,5).rotate((0,0,0),(0,0,1),43)))
(out/'castings.js').write_text('// Generated by tools/castings.py · vertices, outer indices, packed data\nwindow.CICastings={\n'+',\n'.join('  '+k+':'+json.dumps(v) for k,v in parts.items())+'\n};\n')
