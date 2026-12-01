# Clampforge engineering notes

The source STL is Yves Chaudron’s Phase 1 reconstruction of the SOLIDWORKS Model Mania 2021 part. The source PDF identifies the licence as CC BY-NC-SA 4.0. The scope of that licence here is the reference mesh and derivative geometry, drawings and sections. The original challenge used a mechanical load. The thermal load case in this lab is a separate illustrative experiment. [Reference](https://www.printables.com/model/751541-solidworks-model-mania-2021) · [Dimensioned drawing](https://blog-assets.solidworks.com/uploads/sites/4/Model-Mania-2021.jpg)

## How the lab works

1. NumPy reads each binary STL face and integrates area and tetrahedral volume. Signed first moments locate the centroid. Plane intersections produce the section SVGs and circle fits. The underside recess terminates at Y=15 beneath a plate top at Y=20. The tapped, clearance and counterbore regions occupy different lengths along the same Z axis.
2. The replica builds from tangent flange arcs, a hollowed underside, a collar, a rounded lug, a four-hole pattern, stepped bolt seats and the final longitudinal cut. The initial replay loads packed tessellations made by the same CAD builder. A parameter change requests a fresh B-rep from the worker. The underside pocket ceiling uses a 1 mm blend.
3. Two independent, seeded area-weighted sets of 12,000 samples are projected onto the other surface using a bounding-volume hierarchy. The reported percentiles pool both directions. The colour overlay samples replica vertices against the reference. Nominal volume error is −0.444%; the sampled P95 is 0.200 mm and sampled maximum is 1.244 mm. Editing a dimension invalidates the nominal result shown in the interactive comparison.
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

## Mounting-foot diagnostic

After a solve, expand **Heat through each mounting foot** under Thermal evidence. The X and Z coordinates identify the centres of the four mounting holes in millimetres. The table counts downward sink faces and sums their heat flow in watts. A positive value means heat flows into the sink. Uncooled feet have zero sink faces. The JSON export includes the unrounded values under `result.padHeat`.

To reproduce the grid-placement comparison with the nominal reconstructed mesh:

```sh
node web/tests/clamp-cad.mjs /tmp/clamp-mesh.json
node tools/diagnose_pad_paths.mjs /tmp/clamp-mesh.json > pad-paths.json
```

The script checks the three nominal 2 mm placements against the release data. It also repeats each solve with air insulated and pads held at 20 °C. The bore stays at 100 °C and the slit is open. For each placement it reports bore and pad area corrections, individual foot loads, and the number and net heat flow of vertical cell links at each height. Layer heights move with the grid origin.

| Nominal 2 mm grid shift (cells) | Pad faces per foot | Heat at X=12, Z=12 / 92 (W) | Heat at X=92, Z=12 / 92 (W) |
|---|---:|---:|---:|
| 0 | 80 | 30.00 / 30.00 | 29.93 / 29.93 |
| 1/3 | 74 | 28.27 / 28.38 | 28.36 / 28.41 |
| 2/3 | 74 | 30.02 / 29.83 | 29.77 / 29.70 |

At zero shift, a ray grazing a mounting hole could meet two oppositely oriented triangles at nearly the same depth. Counting this as one crossing reversed the solid/void classification farther along the ray. The correction cancels a coincident entry and exit while counting duplicate same-direction hits once. It assumes consistently oriented closed surfaces.

In the 2 mm zero-shift case the correction removed 20 detached cells and raised total pad heat from 98.754 to 119.849 W. The insulated-air test now gives 445.26 W at zero shift and 443.10 W at two-thirds shift. Repeating the full 24-case study changed only the 2 mm zero-shift result. Across the same twelve fine placements the range divided by the mean fell from 18.49% to 5.70%. The 5% target remains open. This spread measures numerical sensitivity to grid placement and pitch. Physical accuracy requires measured temperatures or heat flows under known boundary conditions.
