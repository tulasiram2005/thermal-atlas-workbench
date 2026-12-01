import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {crossingDepths, voxelize} from '../src/clamp/analysis.mjs';
import {unpack} from '../src/clamp/nominal.mjs';

const hit = (z, direction) => ({point: {z}, face: {normal: {z: direction}}});
assert.deepEqual(crossingDepths([hit(1, -1), hit(1, -1)]), [1]);
assert.deepEqual(crossingDepths([hit(1.000001, 1), hit(1, -1)]), []);
assert.deepEqual(crossingDepths([hit(1.001, 1), hit(1, -1)]), [1, 1.001]);

const bytes = readFileSync(new URL('../public/clamp/features/6.bin', import.meta.url));
const mesh = unpack(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
const grid = voxelize(mesh, 52, {pitch: 2});
const solid = (x, y, z) => grid.ids[x + grid.n * (y + grid.ny * z)] >= 0;
// The ray through (5, 1) mm grazes the hole. It passes through the foot
// at z=15 mm and through open space between feet at z=53 mm.
assert.ok(solid(2, 0, 7));
assert.ok(!solid(2, 0, 26));
assert.equal(grid.discarded, 0);
console.log('Mounting-hole tangency, shared edge and nominal flange checks passed.');
