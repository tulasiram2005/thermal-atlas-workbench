# Clampforge engineering notes

The source STL is Yves Chaudron’s Phase 1 reconstruction of the SOLIDWORKS Model Mania 2021 part. The source PDF identifies the licence as CC BY-NC-SA 4.0. The scope of that licence here is the reference mesh and derivative geometry, drawings and sections. The original challenge used a mechanical load. The thermal load case in this lab is a separate illustrative experiment. [Reference](https://www.printables.com/model/751541-solidworks-model-mania-2021) · [Dimensioned drawing](https://blog-assets.solidworks.com/uploads/sites/4/Model-Mania-2021.jpg)

## How the lab works

1. NumPy reads each binary STL face and integrates area and tetrahedral volume. Signed first moments locate the centroid. Plane intersections produce the section SVGs and circle fits. The underside recess terminates at Y=15 beneath a plate top at Y=20. The tapped, clearance and counterbore regions occupy different lengths along the same Z axis.
2. The replica builds from tangent flange arcs, a hollowed underside, a collar, a rounded lug, a four-hole pattern, stepped bolt seats and the final longitudinal cut. The initial replay loads packed tessellations made by the same CAD builder. A parameter change requests a fresh B-rep from the worker. One blend is suppressed by the modelling kernel; inspection of the residual deviations matters near those transitions.
3. Two independent, seeded area-weighted sets of 12,000 samples are projected onto the other surface using a bounding-volume hierarchy. The reported percentiles pool both directions. The colour overlay samples replica vertices against the reference. Nominal volume error is −0.523%; the sampled P95 is 0.226 mm and sampled maximum is 1.245 mm. Editing a dimension invalidates the nominal result shown in the interactive comparison.
4. Ray crossings classify rebuilt geometry at Cartesian cell centres. Small disconnected voxel islands are excluded and counted. For interior faces the thermal conductance is kA/h. Boundary film conductance includes the half-cell resistance in series. A tight slit adds symmetric links across opposing faces. The heated bore can prescribe temperature or heat flux. Pads are either fixed-temperature or finite-conductance contacts. The assumed ambient film applies elsewhere except the insulated slot.
5. Diagonal PCG runs in the worker and explicitly checks the final true residual. The variable boundary and contact operator uses typed arrays, independently of the original C++ cube solver. Transient mode adds heat capacity divided by timestep to the diagonal and advances with backward Euler. Flux paths follow reconstructed −k∇T within occupied cells. Animation speed visualises relative flux magnitude; it has no physical transit-time interpretation.
6. The viewer uses native STL Y-up coordinates. Geometry exports use the reconstructed solid. A section is a visual inspection plane; separately generated orthographic drawings include hidden edges. The microgeometry of the M8 thread is omitted. Pad area on a Cartesian grid is sensitive to alignment. The 4/2/1 mm study is nonmonotonic. No physical clamp temperature, preload, radiation or thermoelastic stress was measured.

## Reproduce

From the repository root, run the following after installing the web dependencies. Analysis requires Node and NumPy; PDF generation also uses ReportLab.

```sh
python3 tools/inspect_stl.py
cd web
node tests/clamp-cad.mjs /tmp/thermal-clamp-mesh.json
node tests/clamp-study.mjs /tmp/thermal-clamp-mesh.json
node tests/clamp-features.mjs
cd ..
python3 tools/clamp_report.py /tmp/thermal-clamp-mesh.json
```

The nominal aluminium properties follow the [ASM/MatWeb 6061-T6 sheet](https://asm.matweb.com/search/SpecificMaterial.asp?bassnum=MA6061T6). The other selectable constants are representative sensitivity inputs. The reference test is an independent 1D slab with prescribed ends. It checks the conduction operator; the 3D mesh study additionally checks geometric sensitivity.

OpenCascade's embind loader creates JavaScript bindings at runtime. Only the content-hashed CAD worker response permits dynamic evaluation; document responses retain the original script restrictions. The browser regression serves the production headers when exercising the worker.
