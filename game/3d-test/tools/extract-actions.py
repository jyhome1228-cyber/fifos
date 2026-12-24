# Extract original kick and new trap channels; never duplicate the player mesh.
# python tools/extract-actions.py /tmp/forza-trap.glb [/tmp/forza-saves.glb]
import json,struct,sys,math
from pathlib import Path
root=Path(__file__).resolve().parents[1]
def read_gltf(path):
    b=Path(path).read_bytes(); size=struct.unpack_from('<I',b,12)[0]
    g=json.loads(b[20:20+size]);bo=20+size+8
    def read(i):
        a=g['accessors'][i];v=g['bufferViews'][a['bufferView']];n={'SCALAR':1,'VEC3':3,'VEC4':4}[a['type']]
        assert a['componentType']==5126 and 'byteStride' not in v
        return list(struct.unpack_from('<'+'f'*(a['count']*n),b,bo+v.get('byteOffset',0)+a.get('byteOffset',0)))
    clips={}
    for a in g['animations']:
        tracks={};duration=0
        for ch in a['channels']:
            target=ch['target'];name=g['nodes'][target['node']]['name'];prop=target['path'];s=a['samplers'][ch['sampler']]
            ts=read(s['input']);vs=read(s['output']);n=4 if prop=='rotation' else 3
            duration=max(duration,ts[-1]-ts[0])
            values=[vs[i:i+n] for i in range(0,len(vs),n)]
            if prop=='rotation':
                for i in range(1,len(values)):
                    if sum(x*y for x,y in zip(values[i-1],values[i]))<0:values[i]=[-x for x in values[i]]
            tracks[(name,prop)]=(ts,values)
        clips[a['name']]=(duration,tracks)
    return clips
base=read_gltf(root/'assets/player-03.glb');new=read_gltf(sys.argv[1])
result={'version':1,'clips':{}}
clips=[('Kick_R',base['Kick_R']),('Trap',new['Trap'])]
if len(sys.argv)>2:
    saves=read_gltf(sys.argv[2]);clips.extend((name,saves[name]) for name in ('SaveLeft','SaveRight'))
for name,(duration,tracks) in clips:
    out=[]
    for (node,prop),(ts,values) in tracks.items():
        out.append([node,prop,[round(t-ts[0],6) for t in ts],[round(x,6) for v in values for x in v]])
    result['clips'][name]={'duration':round(duration,6),'tracks':out}
(root/'assets/player-03-actions.json').write_text(json.dumps(result,separators=(',',':'))+'\n')
print([(name,clip['duration'],len(clip['tracks'])) for name,clip in result['clips'].items()])
