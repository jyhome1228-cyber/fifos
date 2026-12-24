# Extract only animation channels from the original GLB and the baked rig export.
# python tools/extract-gaits.py /tmp/forza-gaits-new.glb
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
clips={name:cl for name,cl in [('Idle',base['Idle']),('Walk',new['Walk']),('Jog',new['Jog']),('Sprint',new['Sprint'])]}
def equal(a,b,prop):
    if prop=='rotation' and sum(x*y for x,y in zip(a,b))<0:b=[-x for x in b]
    return max(abs(x-y) for x,y in zip(a,b))<1e-5
constants=[];dynamic=[]
for key in clips['Idle'][1]:
    prop=key[1];samples=[v for _,tracks in clips.values() for v in tracks[key][1]]
    if all(equal(samples[0],v,prop) for v in samples):constants.append([*key,[round(x,7) for x in samples[0]]])
    else:dynamic.append(key)
result={'version':1,'constants':constants,'clips':{}}
for name,(duration,tracks) in clips.items():
    out=[]
    for node,prop in dynamic:
        ts,values=tracks[(node,prop)];start=ts[0]
        # Preserve constant per-clip channels so blend weights remain correct across all four clips.
        out.append([node,prop,[round(t-start,6) for t in ts],[round(x,6) for v in values for x in v]])
    result['clips'][name]={'duration':round(duration,6),'tracks':out}
(root/'assets/player-03-gaits.json').write_text(json.dumps(result,separators=(',',':'))+'\n')
print('constant channels:',len(constants),'animated channels:',len(dynamic),'clips:',[(k,v['duration']) for k,v in result['clips'].items()])
