// Compare nominal grid placements without changing the production solver.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {assemble, defaults, padHeatByFoot, pcg, voxelize} from '../web/src/clamp/analysis.mjs';

const {mesh, metrics} = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const archived = JSON.parse(readFileSync(new URL('../web/public/data/mesh_study.json', import.meta.url)));
const rows = [];

for (const shift of [0, 1 / 3, 2 / 3]) {
  const settings = {...defaults, pitch: 2, shift, corrected: true, boundaryAreas: metrics.boundaryAreas};
  const grid = voxelize(mesh, 50, settings);
  for (const mode of ['nominal', 'isolated']) {
    const bc = mode === 'nominal' ? settings : {...settings, hAir: 0, fixedBase: true};
    const system = assemble(grid, bc);
    const initial = new Float64Array(grid.cells.length).fill(bc.ambient);
    const {x: temperature, residual} = pcg(system, system.rhs, initial, 0, 1e-11);
    const pads = padHeatByFoot(grid, system.sink, temperature, bc.base);
    const layers = Array.from({length: grid.ny}, (_, y) => ({
      yMm: (y + 0.5 - shift) * grid.h, cells: 0, upwardLinks: 0, upwardWatts: 0
    }));
    let input = 0, air = 0;
    grid.cells.forEach(([, y], i) => {
      const t = temperature[i];
      input += system.hot[i] * (bc.hot - t);
      air += system.air[i] * (t - bc.ambient);
      const layer = layers[y];
      layer.cells++;
      const above = system.links[6 * i + 3]; // +Y, through the horizontal section
      if (above >= 0) {
        layer.upwardLinks++;
        layer.upwardWatts += system.g * (t - temperature[above]);
      }
    });
    const padW = pads.reduce((sum, p) => sum + p.watts, 0);
    const imbalanceW = input - air - padW;
    assert.ok(Math.abs(imbalanceW) < 1e-6);
    assert.ok(pads.every(p => p.faces > 0));
    assert.equal(pads.reduce((sum, p) => sum + p.faces, 0), system.sinkFaces);
    if (mode === 'nominal') {
      const reference = archived.find(row => row.pitchMm === 2 && row.shift === shift);
      assert.ok(Math.abs(reference.padW - padW) < 1e-5, 'Nominal mesh or settings differ from release evidence');
    } else {
      assert.equal(air, 0);
    }
    rows.push({mode, shift, cells: grid.cells.length, discarded: grid.discarded, padW, input, air,
      imbalanceW, residual, pads, layers, boundaryAreas: system.areas});
  }
}
console.log(JSON.stringify(rows, null, 2));
