# Offline authored lateral parries on the original Player 03 rig.
# blender -b FORZA_ELEVEN_Player_03.blend -P tools/bake-saves.py -- /tmp/forza-saves.glb
from pathlib import Path
import sys
helpers=Path(__file__).with_name('bake-trap.py').read_text().split('# Frame, right ankle')[0]
exec(compile(helpers,'bake-trap-helpers','exec'))
# Plant then lean/reach sideways, cushion, return to balanced ready stance.
# Blender +X is model-left in the original rig; exported +X is model-right for local facing +Z.
POSES=[(1,0.0,.045,.12),(5,.06,.14,.28),(11,.42,.26,1.0),(16,.36,.31,.85),(23,.14,.18,.42),(34,0.0,.045,.12)]
def interpolate(f):
    for a,b in zip(POSES,POSES[1:]):
        if a[0]<=f<=b[0]:
            u=(f-a[0])/(b[0]-a[0]);u=u*u*(3-2*u)
            return [a[i]+(b[i]-a[i])*u for i in range(1,4)]
    return list(POSES[-1][1:])
def pose(f,sg):
    move,drop,reach=interpolate(f)
    body((sg*move,0,-drop),.08,.0,-.035)
    # Lean toward the ball and preserve a planted wide stance.
    for name,k in [('spine',.32),('chest',.23)]:
        b=P[name];m=b.matrix.copy();h=m.translation.copy();m=Quaternion((0,1,0),sg*k*reach).to_matrix().to_4x4()@m;m.translation=h;b.matrix=m;update()
    leg_ik('L',(.18+(.24*reach if sg>0 else 0),-.04,.168),(0,-.15,-.10))
    leg_ik('R',(-.18-(.24*reach if sg<0 else 0),-.04,.168),(0,-.15,-.10))
    for side in ['L','R']:
        armS=1 if side=='L' else -1
        lead=armS==sg
        aim_bone('upper_arm.'+side,(armS*(.11+.24*reach if lead else .08),-.15-.06*reach,.02+.12*reach if lead else -.10+.17*reach))
        aim_bone('forearm.'+side,(armS*(.10+.23*reach if lead else .05),-.19,.03+.12*reach))
        aim_bone('hand.'+side,(armS*(.04+.20*reach if lead else .02),-.12,.04+.04*reach))
rig.animation_data_create()
for name,sg in [('SaveLeft',-1),('SaveRight',1)]:
    act=bpy.data.actions.new('FE_'+name);rig.animation_data.action=act
    previous={}
    for f in range(1,35):
        reset();pose(f,sg)
        for p in P:
            q=p.rotation_quaternion.copy()
            if p.name in previous and q.dot(previous[p.name])<0:q.negate();p.rotation_quaternion=q
            previous[p.name]=q.copy()
            p.keyframe_insert('rotation_quaternion',frame=f,group=p.name)
            if p.name=='pelvis':p.keyframe_insert('location',frame=f,group=p.name)
    act.use_fake_user=True
    for fc in act.fcurves:
        for kp in fc.keyframe_points:kp.interpolation='LINEAR'
    track=rig.animation_data.nla_tracks.new();track.name=name
    track.strips.new(name,1,act);track.mute=True;rig.animation_data.action=None
reset();scene.frame_set(1)
bpy.ops.object.select_all(action='DESELECT')
rig.select_set(True)
for o in bpy.data.objects:
    if o.type=='MESH' and any(m.type=='ARMATURE' and m.object==rig for m in o.modifiers):o.select_set(True)
bpy.context.view_layer.objects.active=rig
bpy.ops.export_scene.gltf(filepath=sys.argv[sys.argv.index('--')+1],export_format='GLB',use_selection=True,export_animations=True,export_animation_mode='NLA_TRACKS',export_yup=True,export_skins=True)
