"""Run in frontend with blender -b --factory-startup -P art/mint.py -- coin|flight|icons|test."""
import bpy, sys, pathlib, math
from math import sin, cos, pi, radians
from mathutils import Vector
mode = sys.argv[-1]
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'
sc.cycles.samples = 8
sc.cycles.use_denoising = True
sc.cycles.max_bounces = 4
sc.render.use_persistent_data = True
sc.render.film_transparent = True
sc.render.resolution_x = sc.render.resolution_y = 384 if mode != 'icons' else 192
sc.render.resolution_percentage = 100
sc.render.image_settings.color_mode = 'RGBA'
sc.world = bpy.data.worlds.new("Charcoal")
sc.world.color = (.1,)*3
sc.view_settings.exposure=-.65
build = pathlib.Path.cwd()/'art/build'
assets = build/'icons'
frames = build/'frames'
frames.mkdir(exist_ok=True,parents=True)
assets.mkdir(exist_ok=True,parents=True)

def aim(obj):
    obj.rotation_euler = (-obj.location).to_track_quat('-Z','Y').to_euler()

bpy.ops.object.camera_add(location=(0,0,12))
cam = sc.camera = bpy.context.object
cam.data.type = 'ORTHO'
cam.data.ortho_scale = 4.48
def mat(name,roughness,color):
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    node=m.node_tree.nodes.get('Principled BSDF')
    node.inputs['Metallic'].default_value=1
    node.inputs['Base Color'].default_value=(color,color,color,1)
    node.inputs['Roughness'].default_value=roughness
    return m
chrome=mat('Sterling',.15,.88)
satin=mat('Brushed',.32,.22)
black=mat('Oxidized silver',.27,.022)

for pos,w,h,power in [
    ((-3,-5,2),1,7,850),((5,2,2),2,8,1050),
    ((1,1,-6),10,1,1200),((-3,-2,-4),8,2,650),
    ((-5,4,0),3,6,1250),((-1,-6,-2),6,.3,420),
    ((-2,3,5),7,1.3,720),((2,-2,6),4,1,550),((0,5,-2),8,3,640),
    ((-4,0,4),2,8,500),((6,0,-4),3,8,850),((.6,0,6),.82,8,200)]:
    bpy.ops.object.light_add(type='AREA',location=pos)
    lamp = bpy.context.object
    aim(lamp)
    lamp.data.shape = 'RECTANGLE'
    lamp.data.size, lamp.data.size_y, lamp.data.energy = w,h,power
sweep=lamp
bpy.ops.object.empty_add()
pivot=bpy.context.object

def finish(m=chrome,b=.04):
    ob=bpy.context.object
    ob.parent=pivot
    ob.data.materials.append(m)
    if b:
        mod=ob.modifiers.new('Radius','BEVEL')
        mod.width,mod.segments=b,5
        ob.modifiers.new('Normals','WEIGHTED_NORMAL')
    return ob
def disc(r,z,h,m=chrome,b=.04):
    bpy.ops.mesh.primitive_cylinder_add(vertices=144,radius=r,depth=h,location=(0,0,z))
    return finish(m,b)
def ring(r,z,t,m=chrome,x=0,y=0):
    bpy.ops.mesh.primitive_torus_add(major_radius=r,minor_radius=t,major_segments=112,minor_segments=20,location=(x,y,z))
    bpy.ops.object.shade_smooth()
    return finish(m,0)
def box(pos,size,b=.04,m=chrome,shear=0):
    bpy.ops.mesh.primitive_cube_add(location=pos)
    ob=bpy.context.object
    ob.dimensions=size
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    for v in ob.data.vertices: v.co.x += v.co.y*shear
    return finish(m,b)
def mark(z,scale=1):
    for i in [-1,0,1]:
        box((i*.59*scale,0,z),(.46*scale,1.66*scale,.18*scale),.065*scale,chrome,.42)
def render(path):
    sc.render.filepath=str(path)
    bpy.ops.render.render(write_still=True)

if mode!='icons':
    disc(2,0,.37,chrome,.055)
    for i in range(134):
        a=i*2*pi/134
        box((2*cos(a),2*sin(a),0),(.042,.046,.273),.014).rotation_euler.z=a
    for side in [1,-1]:
        disc(1.9,side*.19,.07,satin,.025)
        ring(1.91,side*.21,.064)
        ring(1.43,side*.232,.021)
        disc(1.37,side*.225,.04,black,.02)
        mark(side*.306)
        for text,angle,step in [('WEB RELAY',pi/2,-.186),('S T U D I O',-pi/2,.132)]:
            for i,ch in enumerate(text):
                if ch==' ':continue
                a=angle+(i-(len(text)-1)/2)*step
                bpy.ops.object.text_add(location=(1.68*cos(a),1.68*sin(a),side*.23))
                ob=bpy.context.object
                ob.data.body=ch
                ob.data.align_x='CENTER'
                ob.data.align_y='CENTER'
                ob.data.size=.34 if step<0 else .233
                ob.data.extrude=.023
                ob.data.bevel_depth=.006
                ob.rotation_euler.z=a-angle
                if side<0:
                    ob.location.x *= -1
                    ob.rotation_euler.y=pi
                    ob.rotation_euler.z *= -1
                finish(chrome,0)
        for i in range(2):
            for j in range(-4,5):
                a=pi*i+.113*j
                box((1.67*cos(a),1.67*sin(a),side*.236),(.23,.045,.045),.015).rotation_euler.z=a
    for i in (range(42) if mode=='coin' else [] if mode=='flight' else [41,0,19]):
        t=i/41
        pivot.rotation_euler=(radians(9*t+16*sin(t*pi*2)),radians(-270+259*(1-(1-t)**1.43)),radians(-14*(1-t)))
        sweep.location.x=5*cos(t*2*pi)-3.4
        aim(sweep)
        render(frames/('%02d.png'%i))

    # Bank into the arc, show the reeded edge, counter-rotate and settle.
    # Both ends use the same pose and light as the face-on hold at frame 41.
    if mode in ('coin', 'flight'):
        for i in range(1,29):
            t=i/28
            bank=sin(pi*min(t/.77,1))**2
            settle=sin(pi*max(0,(t-.77)/.23))**2
            pivot.rotation_euler=tuple(map(radians,(
                9-24*bank+3*settle,
                -11-69*bank+7*settle,
                22*bank-8*sin(2*pi*t)*sin(pi*t)-3*settle)))
            sweep.location.x=1.6-5.7*sin(pi*t)**2
            sweep.location.y=1.2*sin(2*pi*t)*sin(pi*t)
            aim(sweep)
            render(frames/('%02d.png'%(41+i)))

if mode=='icons':
    sc.cycles.samples=14
    sc.view_settings.exposure=-.95
    def icon(name, x=-16,y=-19,z=0):
        pivot.rotation_euler=tuple(radians(a) for a in (x,y,z))
        render(assets/(name+'.png'))
        for obj in list(pivot.children):
            bpy.data.objects.remove(obj,do_unlink=True)
    def tube(coords,w):
        curve=bpy.data.curves.new('Cast','CURVE')
        curve.dimensions='3D'
        curve.bevel_depth=w
        curve.bevel_resolution=6
        curve.use_fill_caps=True
        spline=curve.splines.new('BEZIER')
        spline.bezier_points.add(len(coords)-1)
        for p,co in zip(spline.bezier_points,coords):
            p.co=co
            p.handle_left_type=p.handle_right_type='AUTO'
        obj=bpy.data.objects.new('Loop',curve)
        sc.collection.objects.link(obj)
        obj.parent=pivot
        curve.materials.append(chrome)
    def ball(x,y,z,r):
        bpy.ops.mesh.primitive_uv_sphere_add(radius=r,location=(x,y,z))
        bpy.ops.object.shade_smooth()
        return finish(chrome,0)
    tube([(-1.35,1.35,0),(-1.45,.47,0),(-.58,-.68,0),(.52,-1.47,0),(1.38,-1.34,0)],.34)
    for i in [0,1]:
        ob=box((1.22 if i else -1.08,-1.08 if i else 1.22,.06),(1.18,.98,.89),.29)
        ob.rotation_euler.z=radians(75 if i else 15)
    icon('phone',-12,-12,-6)
    for i in [-1,0,1]:
        box((0,0,i*.81),(2.65,2.65,.42),.2,chrome if i else satin)
    icon('stack',-70,0,43)
    box((0,0,-.4),(3.45,2.6,.41),.19)
    box((-.89,1.26,-.4),(1.57,.79,.41),.19)
    box((0,0,0),(3.16,2.35,.32),.14,satin)
    box((0,-.25,.4),(3.5,2.22,.42),.2).rotation_euler.x=.27
    icon('folder',-14,-26,5)
    ring(1.64,0,.26)
    ring(1.1,0,.15,satin)
    ring(.54,0,.19)
    ball(0,0,0,.22)
    icon('target',-18,-26)
    ring(1.63,0,.17)
    ring(1.35,0,.06,satin)
    icon('gauge',0,0)
    for i in [-1,1]:
        ob=ring(.69,i*.73,.24)
        ob.rotation_euler.y=i*.55
    icon('link',-8,12,-42)
    ball(0,.84,0,.82)
    box((0,-.87,0),(3.36,1.64,1.39),.68)
    icon('person')
    for i in [-1,1]:
        ball(i*.9,.72,0,.64)
        box((i*.9,-.72,0),(1.73,1.5,1.22),.57)
    icon('people')
    for i in [-1,0,1]:
        ball(i*1.35,0,0,.53)
    icon('more')
    for i in [-1,1]:
        for j in [-1,1]:
            box((.84*i,.84*j,0),(1.45,1.45,.86),.32,chrome if i*j>0 else satin)
    icon('grid')
    for i in [-1,0,1]:
        box((1.06*i,-.37+.41*i,0),(.91,2.32+.82*i,1),.29)
    icon('bars')
    box((0,0,0),(.78,3.54,.8),.3)
    for i in [-1,1]:
        box((.67*i,.93,0),(.77,2.43,.8),.31).rotation_euler.z=.77*i
    icon('send',-12,-10,-40)
    # A hollow spun cup, with turned stem and loop handles.
    coords=[(.02,-1.75),(.98,-1.75),(1,-1.55),(.78,-1.43),(.32,-1.32),(.19,-1.1),(.2,-.55),(.32,-.4),(.7,-.2),(1.06,.27),(1.28,1.41),(1.22,1.51),(1.12,1.49),(.93,.38),(.4,-.14),(.02,-.16)]
    verts=[(r*cos(j*pi/48),r*sin(j*pi/48),z) for r,z in coords for j in range(96)]
    faces=[(i*96+j,i*96+(j+1)%96,(i+1)*96+(j+1)%96,(i+1)*96+j) for i in range(len(coords)-1) for j in range(96)]
    mesh=bpy.data.meshes.new('Cup')
    mesh.from_pydata(verts,[],faces)
    cup=bpy.data.objects.new('Trophy',mesh)
    sc.collection.objects.link(cup)
    cup.parent=pivot
    mesh.materials.append(chrome)
    for f in mesh.polygons:f.use_smooth=True
    for i in [-1,1]:
        tube([(i*1.15,0,1.16),(i*1.83,0,1.27),(i*1.59,0,.35),(i*.84,0,-.05)],.127)
    ring(1.23,1.45,.087)
    disc(1,-1.7,.26,satin)
    icon('cup',-72,0,-9)
