# Offline authoring: blender -b PLAYER_03.blend -P tools/bake-trap.py -- /tmp/forza-trap.glb
# A short, original sole/instep cushioning pose on the unchanged Player 03 rig.
import bpy, math, sys
from mathutils import Vector, Quaternion
from math import pi, sin, cos
rig=next(o for o in bpy.data.objects if o.type=='ARMATURE')
P=rig.pose.bones
scene=bpy.context.scene
scene.render.fps=30
rig.animation_data_clear()
def update():bpy.context.view_layer.update()
def reset():
    for b in P:
        b.rotation_mode='QUATERNION';b.rotation_quaternion=Quaternion((1,0,0,0));b.location=(0,0,0);b.scale=(1,1,1)
    update()
def pitch(name,angle,axis='X'):
    b=P[name];q=Quaternion((1,0,0) if axis=='X' else (0,1,0) if axis=='Y' else (0,0,1),angle);b.rotation_quaternion=q;update()
def set_world_loc(name,delta):
    b=P[name];m=b.matrix.copy();m.translation=m.translation+Vector(delta);b.matrix=m;update()
def aim_bone(name,direction):
    b=P[name];source=(b.tail-b.head).normalized();dest=Vector(direction).normalized()
    if source.length<.001 or dest.length<.001:return
    rot=source.rotation_difference(dest);m=b.matrix.copy();h=m.translation.copy()
    m=(rot.to_matrix().to_4x4()@m);m.translation=h;b.matrix=m;update()
def aim_at(name,target):aim_bone(name,Vector(target)-P[name].head)
def roll_bone(name,radians):
    p=P[name];axis=(p.tail-p.head).normalized();m=p.matrix.copy();h=m.translation.copy()
    m=Quaternion(axis,radians).to_matrix().to_4x4()@m;m.translation=h;p.matrix=m;update()
def leg_ik(side,ankle,footdir=(0,-.15,-.10),bend=(-.0,-1,0)):
    upper=P['thigh.'+side];lower=P['shin.'+side];h=upper.head.copy()
    l1=upper.bone.length;l2=lower.bone.length
    v=Vector(ankle)-h;dist=min(max(v.length,.08),l1+l2-.005);u=v.normalized()
    t=(l1*l1-l2*l2+dist*dist)/(2*dist);r=math.sqrt(max(0,l1*l1-t*t))
    pref=Vector(bend);pref=(pref-u*pref.dot(u)).normalized()
    if pref.length<.01:pref=Vector((0,-1,0))
    k=h+u*t+pref*r;target=h+u*dist
    aim_at('thigh.'+side,k);aim_at('shin.'+side,target);aim_bone('foot.'+side,footdir)
def arm_pose(side,swing=0,spread=.08,bend=.45):
    sg=-1 if side=='R' else 1
    # upper arm follows torso with natural shoulder roll, elbow bends toward movement direction
    aim_bone('upper_arm.'+side,(sg*spread,swing,-.28))
    aim_bone('forearm.'+side,(sg*(-.022 if spread<.12 else .035),-.26*bend+swing*.20,-.24*(1-bend)))
    f=P['forearm.'+side].tail-P['forearm.'+side].head
    aim_bone('hand.'+side,f+Vector((0,-.018,.005)));roll_bone('hand.'+side,sg*1.10)
def body(shift=(0,0,0),lean=.07,twist=0,head=-.02):
    set_world_loc('pelvis',shift)
    pitch('spine',lean*.45);pitch('chest',lean*.55)
    if abs(twist)>.001:
        b=P['chest'];b.rotation_quaternion=b.rotation_quaternion@Quaternion((0,1,0),twist);update()
    pitch('head',head)


# Frame, right ankle forward position (Blender -Y), ankle height, pelvis drop, arms.
# Frame 7 is contact; the foot withdraws with the ball instead of swinging through it.
POSES=[(1,.02,.168,.025,.03),(4,-.12,.19,.045,.08),(7,-.34,.19,.064,.12),(10,-.18,.17,.071,.09),(14,-.045,.168,.044,.05),(19,.02,.168,.025,.03)]
def trap(f):
    for a,b in zip(POSES,POSES[1:]):
        if a[0]<=f<=b[0]:
            u=(f-a[0])/(b[0]-a[0]);u=u*u*(3-2*u);v=[a[i]+(b[i]-a[i])*u for i in range(1,len(a))];break
    else:v=list(POSES[-1][1:])
    ry,rz,drop,arms=v
    body((.023,0,-drop),.045+.18*arms,.04,-.025)
    leg_ik('L',(.145,-.015,.168),(0,-.15,-.10))
    leg_ik('R',(-.12,ry,rz),(0,-.15,-.045))
    arm_pose('L',-arms,.13,.32);arm_pose('R',arms*.5,.13,.33)
rig.animation_data_create();act=bpy.data.actions.new('FE_Trap');rig.animation_data.action=act
previous={}
for f in range(1,20):
    reset();trap(f)
    for p in P:
        q=p.rotation_quaternion.copy()
        if p.name in previous and q.dot(previous[p.name])<0:q.negate();p.rotation_quaternion=q
        previous[p.name]=q.copy()
        p.keyframe_insert('rotation_quaternion',frame=f,group=p.name)
        if p.name=='pelvis':p.keyframe_insert('location',frame=f,group=p.name)
act.use_fake_user=True
for fc in act.fcurves:
    for kp in fc.keyframe_points:kp.interpolation='LINEAR'
track=rig.animation_data.nla_tracks.new();track.name='Trap'
track.strips.new('Trap',1,act);track.mute=True;rig.animation_data.action=None
reset();scene.frame_set(1)
bpy.ops.object.select_all(action='DESELECT')
rig.select_set(True)
for o in bpy.data.objects:
    if o.type=='MESH' and any(m.type=='ARMATURE' and m.object==rig for m in o.modifiers):o.select_set(True)
bpy.context.view_layer.objects.active=rig
bpy.ops.export_scene.gltf(filepath=sys.argv[sys.argv.index('--')+1],export_format='GLB',use_selection=True,export_animations=True,export_animation_mode='NLA_TRACKS',export_yup=True,export_skins=True)
