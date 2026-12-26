"""Run blender -b --factory-startup -P art/relay.py from frontend."""
import bpy, math, pathlib
from mathutils import Vector
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.samples = 18
scene.cycles.use_denoising = True
scene.render.film_transparent = True
scene.render.resolution_x, scene.render.resolution_y = 840, 620
scene.render.resolution_percentage = 100
scene.render.image_settings.color_mode = 'RGBA'
scene.world = bpy.data.worlds.new("Charcoal")
scene.world.color = (.055,)*3

def aim(obj):
    obj.rotation_euler = (-obj.location).to_track_quat('-Z','Y').to_euler()

bpy.ops.object.camera_add(location=(4,-11,4))
cam = scene.camera = bpy.context.object
aim(cam)
cam.data.type = 'ORTHO'
cam.data.ortho_scale = 6.35
metal = bpy.data.materials.new("Polished rhodium")
metal.use_nodes = True
bsdf = metal.node_tree.nodes.get('Principled BSDF')
bsdf.inputs['Metallic'].default_value = 1
bsdf.inputs['Roughness'].default_value = .115
for i in [-1,0,1]:
    bpy.ops.mesh.primitive_cube_add(location=(i*1.25,0,0))
    blade = bpy.context.object
    blade.name = 'Relay / %d' % (i+2)
    blade.dimensions = (.93,1.34,3.35)
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    for v in blade.data.vertices:
        v.co.x += .46*v.co.z
    bevel = blade.modifiers.new('Rolled edge','BEVEL')
    bevel.width, bevel.segments = .205, 16
    blade.modifiers.new('Face normals','WEIGHTED_NORMAL')
    blade.data.materials.append(metal)
    blade.rotation_euler.z = -.1+i*.12
for pos,w,h,power in [
    ((-3,-5,2),1,7,850),((5,2,2),2,8,1050),
    ((1,1,6),10,1,1200),((-3,-2,-4),8,2,650),
    ((-5,4,0),3,6,1250),((-1,-6,-2),6,.3,420)]:
    bpy.ops.object.light_add(type='AREA',location=pos)
    lamp = bpy.context.object
    aim(lamp)
    lamp.data.shape = 'RECTANGLE'
    lamp.data.size, lamp.data.size_y, lamp.data.energy = w,h,power
scene.render.filepath = str(pathlib.Path.cwd()/'art/build/relay.png')
bpy.ops.render.render(write_still=True)
