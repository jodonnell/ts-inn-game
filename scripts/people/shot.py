import math
from mathutils import Vector
sc=bpy.context.scene; mat=bpy.data.materials.new('m'); mat.use_nodes=True; nt=mat.node_tree; bs=nt.nodes.get('Principled BSDF'); va=nt.nodes.new('ShaderNodeVertexColor'); va.layer_name='Col'
nt.links.new(va.outputs['Color'],bs.inputs['Base Color']); bs.inputs['Roughness'].default_value=.85; bs.inputs['Specular IOR Level'].default_value=.18
for o in PARTS: o.data.materials.append(mat)
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.75,.70,.66,1); w.node_tree.nodes['Background'].inputs[1].default_value=.55
def sun(rx,rz,p,c,a=.35):
    l=bpy.data.lights.new('s','SUN'); l.energy=p; l.color=c; l.angle=a; o=bpy.data.objects.new('s',l); o.rotation_euler=(math.radians(rx),0,math.radians(rz)); sc.collection.objects.link(o)
sun(48,-38,3.0,(1,.93,.84)); sun(60,140,.8,(.8,.88,1))
cam=bpy.data.cameras.new('c'); cam.type='ORTHO'; co=bpy.data.objects.new('c',cam); sc.collection.objects.link(co); sc.camera=co
sc.render.engine='CYCLES'; sc.cycles.samples=16; sc.cycles.use_denoising=True; sc.view_settings.view_transform='Standard'
try:
    pr=bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type='METAL'; pr.get_devices(); [setattr(d,'use',True) for d in pr.devices]; sc.cycles.device='GPU'
except Exception as x: print(x)
sc.render.film_transparent=False
def shot(name,yaw,pitch,scale=1.62,mid=.70,w=620,hh=820):
    y,p=math.radians(yaw),math.radians(pitch); d=Vector((math.sin(y)*math.cos(p),-math.cos(y)*math.cos(p),math.sin(p))); co.location=Vector((0,0,mid))+d*5; co.rotation_euler=(math.pi/2-p,0,y); cam.ortho_scale=scale; sc.render.resolution_x,sc.render.resolution_y=w,hh; sc.render.filepath='/private/tmp/claude-501/s/093607817109/scratchpad/sculpt/'+name+'.png'; bpy.ops.render.render(write_still=True)
tag='low' if LOW else 'hi'
for n,yaw,p in (('a',8,18),('b',45,30),('c',200,25)): shot(tag+'-'+n,yaw,p)
