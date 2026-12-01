# Clampforge upgrade evaluation

Baseline application revision `03bcade`. The final browser audit exercised `9f58f50` in GitHub Actions run 46534671811. The nominal comparison includes both the revised pocket ceiling and corrected boundary conductances.

## Nominal reconstruction and steady solve

| Quantity | Baseline | Upgrade |
|---|---:|---:|
| CAD volume (mm³) | 140297.75 | 140408.54 |
| CAD area (mm²) | 51787.16 | 51566.43 |
| Volume error (%) | -0.523 | -0.444 |
| Area error (%) | 2.201 | 1.765 |
| Surface deviation mean (mm) | 0.0485 | 0.0451 |
| Surface deviation p95 (mm) | 0.2257 | 0.1999 |
| Surface deviation max (mm) | 1.2449 | 1.2438 |
| Active cells | 16080 | 16080 |
| Pitch (mm) | 2.08 | 2.08 |
| Minimum (°C) | 71.959 | 72.227 |
| Mean (°C) | 93.729 | 93.808 |
| Peak (°C) | 99.996 | 99.995 |
| Bore input (W) | 157.82 | 151.49 |
| Heat to pads (W) | 118.28 | 118.78 |
| Heat to air (W) | 39.534 | 32.714 |
| Signed imbalance (W) | -8.8032e-08 | 1.2764e-09 |
| True relative residual | 9.7515e-10 | 8.8447e-12 |
| Free bore growth (mm) | 0.08464 | 0.084734 |

The ceiling of the underside recess now has a 1 mm blend. The revised volume passes the 0.5% target. Area, P95 and maximum deviation miss their respective targets of 1%, 0.15 mm and 0.6 mm. The maximum is sampled. Its precise location was not established by this test.

## Mesh placement and verification

| Pitch (mm) | Minimum pad heat (W) | Maximum pad heat (W) |
|---:|---:|---:|
| 1 | 118.308 | 118.537 |
| 1.25 | 118.027 | 118.251 |
| 1.5 | 116.126 | 120.121 |
| 2 | 98.754 | 119.314 |
| 2.08 | 114.103 | 118.776 |
| 2.5 | 115.189 | 116.616 |
| 3 | 107.833 | 117.341 |
| 4 | 109.457 | 120.494 |

**Original release measurements.** The subsequent mounting-hole crossing correction raised the 2 mm zero-shift value to 119.849 W. The revised twelve-placement spread is 5.70%. See the [mounting-foot diagnostic](CLAMPFORGE.md#mounting-foot-diagnostic) for the reproduced fault and updated results.

At 1, 1.5, 2 and 2.08 mm the observed range divided by the mean across twelve placements is 18.49%. The target was 5%. In the hollow-cylinder check, correction reduced absolute heat-rate error at three of six pitches. Matching total surface area leaves local stair-step and connectivity errors. Three placements do not bound physical error.

## Contact and temperature sensitivity

With two cooled feet and prescribed bore flux, mean temperature changed from 117.55 °C open to 113.33 °C in contact. Peak temperature fell from 140.80 °C to 127.93 °C. Adding the steel bolt conductance of 0.06981 W/K gave a further mean reduction of 0.0124 °C. All nine scenario and contact combinations met the 0.000001 W balance criterion. Preload and deformation are unmeasured.

Temperature superposition was compared with eight full solves. The largest cell difference was 4.14e-07 °C and the largest heat-rate difference was 1.97e-09 W. Maximum measured field-combination time was 2.09 ms. Rendering is additional.

## Surrogate on nominal split cooling

A seeded Latin hypercube produced 300 full solves at 2.5 mm. A two-hidden-layer network with 32 units per layer was trained on 240 cases. The following results use the 60 held-out cases.

| Output | R² | Mean absolute error | Maximum absolute error |
|---|---:|---:|---:|
| Mean temperature | 0.99969 | 0.60207 | 2.43193 |
| Pad heat | 0.99910 | 0.35385 | 3.05008 |
| Air heat | 0.99949 | 0.35768 | 1.46370 |
| Pad share | 0.99964 | 0.00297 | 0.01104 |

Average prediction latency was 0.0051 ms in Node. Median held-out assembly and solve time on a precomputed grid was 66.31 ms. The solver-confirmation control allows an individual prediction to be checked.

## Interface and limits

Mobile Lighthouse performance moved from 60 to 61 and accessibility held at 100. Desktop scores were 64 and 100. These single CI runs do not establish a repeatable one-point speed improvement. First part paint took 1.681 s and a three-second orbit averaged 59.89 rendered frames/s in headless Chrome with software rendering. Physical laptop and phone frame rates remain unmeasured.

Browser coverage included 360, 768, 1280 and 1920 px widths, zero recorded console errors and zero external requests. The final axe scan reported zero violations in its tested state. Numerical regression covered four native test groups and 24 native/WebAssembly comparisons.

The viewer uses camera presets, a measured mesh, an interpolated thermal surface and a clipped section. Interpolation improves readability. The palette has a pale middle and dark endpoints, so numeric values and the Inferno option matter for grayscale interpretation. The assembly shows a screw and washer with a tapped lug. The model has no independently specified nut. Screenshot/video export, a command palette, shareable URL state, a draggable view cube and physical validation are outside this release.

![Desktop thermal inspection](screens/thermal-1440.png)

![Mobile section](screens/section-390.png)
