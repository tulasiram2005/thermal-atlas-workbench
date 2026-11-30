"""Build a printable nominal study from the measured CAD mesh and saved solver evidence."""
import argparse
import json
from pathlib import Path
import numpy as np
from reportlab.pdfgen.canvas import Canvas
from reportlab.lib.colors import HexColor, Color
from inspect_stl import section

root = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser()
parser.add_argument('mesh',type=Path)
args = parser.parse_args()
mesh = json.loads(args.mesh.read_text())['mesh']
tri = np.array(mesh['vertices']).reshape(-1,3)[np.array(mesh['triangles']).reshape(-1,3)]
report = json.loads((root/'docs/clamp-study.json').read_text())
ref = json.loads((root/'docs/stl_measurements.json').read_text())
out = root/'web/public/clamp/Clampforge-study.pdf'
c = Canvas(str(out),pagesize=(595,842))
c.setTitle('Clampforge | Split clamp reference and thermal study')
def text(x,y,content,size=11,bold=False):
    c.setFillColor(HexColor('#17252c'));c.setFont('Helvetica-Bold' if bold else 'Helvetica',size);c.drawString(x,y,content)
def rule(y):
    c.setStrokeColor(HexColor('#afbabd'));c.line(42,y,553,y)
def page(n,title):
    text(42,796,'THERMAL ATLAS   /   CLAMPFORGE',10,True);text(528,796,f'{n:02}',10);rule(782);text(42,740,title,28)
def footer():
    rule(63);text(42,44,'Model Mania 2021 | Reference mesh by Yves Chaudron (Frank 3D) | CC BY-NC-SA 4.0',9)
page(1,'Rebuilding the split clamp')
text(42,710,'Seven parametric stages reconstruct the casting from measured sections and the Phase 1 drawing.')
# Painter-sorted triangles in an orthographic view; no screenshot or external image asset.
look=np.array([1.1,.85,1.45]);look/=np.linalg.norm(look)
right=np.cross([0.,1.,0.],look);right/=np.linalg.norm(right);up=np.cross(look,right)
xy=np.stack([tri@right,tri@up],axis=-1);xy-=xy.reshape(-1,2).min(0);xy*=3.0;xy+=np.array([104.,403.])
normal=np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0]);normal/=np.maximum(1e-12,np.linalg.norm(normal,axis=1))[:,None]
for i in np.argsort((tri@look).mean(1)):
    if normal[i]@look<=0:continue
    light=.65+.31*(normal[i]@np.array([-.5,.8,.32]))
    c.setFillColor(Color(*(light*np.array([.85,.69,.45]))))
    p=c.beginPath();p.moveTo(*xy[i,0]);p.lineTo(*xy[i,1]);p.lineTo(*xy[i,2]);p.close();c.drawPath(p,fill=1,stroke=0)
text(42,377,'Nominal dimensions (mm)',15,True);text(42,354,'Collar OD 60 / bore 50 / height 60. Four Ø14 mounting holes on an 80 mm square.')
text(42,335,'The 3 mm saw cut crosses the collar, lug and flange. The lug has a 7 mm tap drill,')
text(42,317,'a 9 mm clearance hole and a 15 mm counterbore. The reference STL omits threads.')
rule(297)
text(42,268,'Fidelity against the supplied STL',15,True)
m=report['metrics'];d=report['deviation']
for j,s in enumerate([
    f"Volume {m['volume']:,.1f} vs {ref['volume_mm3']:,.1f} mm³   |   Difference {100*(m['volume']/ref['volume_mm3']-1):+.3f}%",
    f"Mean deviation {d['mean']:.3f} mm   |   P95 {d['p95']:.3f} mm   |   Sample maximum {d['max']:.3f} mm",
    '24,000 area-weighted surface samples across both directions. The sampled maximum',
    'is a lower bound on the continuous maximum. Pocket-ceiling blend radius: 1 mm.',
    'Evaluate the final heat rates with the mesh study on page 2.']):
    text(42,239-19*j,s)
footer();c.showPage()
page(2,'Thermal evidence')
text(42,704,'Steady heat conduction in Al 6061-T6. Bore fixed at 100 °C. Sink fixed at 20 °C behind')
text(42,684,'a pad conductance of 1,800 W/(m² K). Ambient 22 °C and air film 12 W/(m² K).')
rows=report['cases'];a=next(r for r in rows if r['n']==50 and not r['tight']);b=next(r for r in rows if r['n']==50 and r['tight'])
text(42,635,'Grid sensitivity, area-corrected open slit',16,True)
for i,s in enumerate(['Pitch (mm)','Active cells','Mean (°C)','Pad heat (W)','Air heat (W)']):text(42+102*i,605,s,10,True)
for j,r in enumerate(v for v in rows if not v['tight']):
    for i,v in enumerate([f"{r['h']:.2f}",f"{r['count']:,}",f"{r['mean']:.3f}",f"{r['baseW']:.3f}",f"{r['airW']:.3f}"]):text(42+102*i,578-26*j,v)
rule(481)
text(42,448,'Energy and contact comparison',16,True)
for j,s in enumerate([f"At 50 x 50 footprint: {a['input']:.4f} W enters, {a['baseW']:.4f} W leaves through the pads",
    f"and {a['airW']:.4f} W leaves to air. Signed imbalance {a['balance']:.2e} W.",
    f"Adding {b['contacts']} slit links at 2,500 W/(m² K) changes mean temperature by",
    f"{b['mean']-a['mean']:+.6f} °C. With symmetric forcing the opposite slit faces are already close",
    'in temperature. Contact conductance alone does not imply substantial heat transfer.',
    'Pad heat is sensitive to the stair-stepped contact area. Mesh independence is unproven.',
    f"Independent 1D slab maximum temperature error: {report['slabMaxErrorC']:.2e} °C.",
    'Transient mode starts at ambient and solves twelve implicit five-second steps.',
    'ANSYS-style post-processing. Material and contact values are modelling assumptions.',
    'No measured part temperatures, bolt preload or physical stress validation are available.']):
    text(42,418-22*j,s)
url='https://thermal-atlas-workbench.vercel.app/clamp.html'
text(42,134,url,11,True);c.linkURL(url,(42,130,380,148));footer();c.save()
