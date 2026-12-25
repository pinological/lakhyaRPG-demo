// The four places a night can be fought in. Break a gate to carry the fight into the next one.
import { COURT } from './parkour.js';
import { DURBAR, HILL } from './env.js';
export const AREAS = [{ name: 'Basantapur Square', x: 0, z: 0, r: 21 }, { name: 'the Temple Court', x: COURT.x, z: COURT.z, r: 19 }, { name: 'the Durbar Court', x: DURBAR.x, z: DURBAR.z, r: 19 }, { name: 'Swayambhu Hill', x: HILL.x, z: HILL.z, r: 14 }];
export const areaAt = (x, z) => (x > 38.5 && z > -45.5 ? 3 : z > -28 ? 0 : x < 30 ? 1 : 2);
export const within = (A, x, z, pad = 0) => Math.abs(x - A.x) < A.r + pad && Math.abs(z - A.z) < A.r + pad;
// where the square's six lantern lights go while he fights in another court: [x, z]
export const LAMPS = [null, [[-8.4, -54], [8.4, -54], [-8.4, -65.3], [8.4, -65.3], [-6, -73], [6, -73]].map(([x, z]) => [COURT.x + x, z]), [[-11, -11], [11, -11], [-11, 11], [11, 11], [-4, 2], [4, 2]].map(([x, z]) => [DURBAR.x + x, DURBAR.z + z]), [[-6, 10.5], [6, 10.5], [-14, 3], [14, 3], [-13, -10], [13, -10]].map(([x, z]) => [HILL.x + x, HILL.z + z])];
// put a thing back if it has wandered off the map
export function keep(world, o) { if (o.z < -28 || o.x > 38.5) { [o.x, o.z] = world.fence(o.x, o.z); return; } o.x = Math.max(-24.5, Math.min(24.5, o.x)); o.z = Math.min(24.5, o.z); }
