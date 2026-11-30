"""Measure the Phase 1 triangle mesh in its native Y-up millimetre coordinates."""
import argparse
import hashlib
import json
from pathlib import Path
import numpy as np


def section(triangles, axis, level):
    edges = []
    for start, end in [(0, 1), (1, 2), (2, 0)]:
        a, b = triangles[:, start], triangles[:, end]
        crosses = (a[:, axis] < level) != (b[:, axis] < level)
        indices = np.flatnonzero(crosses)
        t = (level - a[indices, axis]) / (b[indices, axis] - a[indices, axis])
        edges.extend(zip(indices, a[indices] + t[:, None] * (b[indices] - a[indices])))
    edges.sort(key=lambda row: row[0])
    return np.delete(np.array([p for _, p in edges]).reshape(-1, 2, 3), axis, axis=2)


def fit(segments, centre, radius):
    vertices = np.unique(segments.reshape(-1, 2).round(5), axis=0)
    points = vertices[np.abs(np.linalg.norm(vertices-centre, axis=1)-radius) < .09]
    matrix = np.column_stack((2*points, np.ones(len(points))))
    x, y, c = np.linalg.lstsq(matrix, (points**2).sum(axis=1), rcond=None)[0]
    return dict(centre=[x,y], diameter=2*np.sqrt(c+x*x+y*y), samples=len(points))


def inspect(path, output):
    data = path.read_bytes()
    count = int.from_bytes(data[80:84], 'little')
    if len(data) != 84+50*count:
        raise ValueError('Unexpected binary STL size')
    dtype = np.dtype([('normal','<f4',3),('vertices','<f4',(3,3)),('attribute','<u2')])
    t = np.frombuffer(data[84:], dtype=dtype)['vertices'].astype(float)
    cross = np.cross(t[:,1]-t[:,0], t[:,2]-t[:,0])
    area = np.linalg.norm(cross, axis=1)/2
    volumes = (t[:,0]*np.cross(t[:,1],t[:,2])).sum(axis=1)/6
    result = dict(triangles=count, sha256=hashlib.sha256(data).hexdigest(), units='mm',
                  bounds=[t.min((0,1)).tolist(),t.max((0,1)).tolist()],
                  volume_mm3=abs(volumes.sum()), area_mm2=area.sum(),
                  centroid_mm=(t.sum(axis=1)*volumes[:,None]).sum(axis=0).tolist())
    result['centroid_mm']=(np.array(result['centroid_mm'])/(4*volumes.sum())).tolist()
    result['horizontal_faces']=[]
    for y in [0,15,20,60]:
        mask=(abs(t[:,:,1]-y)<1e-4).all(axis=1)
        for sign in [-1,1]:
            selected=mask & (cross[:,1]*sign>0)
            if selected.any():
                result['horizontal_faces'].append(dict(y=y,normal_y=sign,area_mm2=area[selected].sum()))
    result['circles']={}
    for name,axis,level,centre,radius in [
        ('bore',1,58,[52,52],25),('collar',1,58,[52,52],30),
        *[(f'mount_{x}_{z}',1,6,[x,z],7) for x in [12,92] for z in [12,92]],
        ('lug_minus_z',2,40,[88,42],3.5),('lug_plus_z',2,57,[88,42],4.5),
        ('counterbore',2,66,[88,42],7.5)]:
        result['circles'][name]=fit(section(t,axis,level),centre,radius)
    flat=np.ptp(t[:,:,2],axis=1)<1e-5
    result['lug_and_slot_z_planes_mm']=sorted(np.unique(t[flat,0,2].round(3)).tolist())
    for axis,level in [(1,5),(1,10),(1,14),(1,17),(1,42),(0,88),(2,52)]:
        lines=section(t,axis,level)
        path_data=' '.join(f'M{a:.3f},{b:.3f} L{c:.3f},{d:.3f}' for (a,b),(c,d) in lines)
        (output/'sections'/f'{"xyz"[axis]}-{level}.svg').write_text(
            f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="-3 -3 110 110"><title>Section {"XYZ"[axis]} = {level} mm</title><path d="{path_data}" fill="none" stroke="#85939c" stroke-width=".38"/></svg>')
    (output/'stl_measurements.json').write_text(json.dumps(result,indent=2)+'\n')
    print(json.dumps(result,indent=2))


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('stl',type=Path,default='web/public/clamp/phase-1.stl',nargs='?')
    parser.add_argument('--output',type=Path,default=Path('docs'))
    args=parser.parse_args()
    (args.output/'sections').mkdir(parents=True,exist_ok=True)
    inspect(args.stl,args.output)
