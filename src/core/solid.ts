// The laid-out sheet as one closed solid, and as an STL file.
import type { ManifoldToplevel } from 'manifold-3d';
import type { LaidOut } from './layout';
import { RULES, pieces, type Point, type Profile } from './sheet';

export interface Mesh { triangles: Float32Array }

/** `plate: false` gives the lines and dots alone, flat underneath, to print straight onto a sheet of paper. */
export function solid(wasm: ManifoldToplevel, sheet: LaidOut, plate = true, rules: Profile = RULES): Mesh {
  const { Manifold, CrossSection } = wasm;
  const top = RULES.plate, sink = 0.2;
  const flip = ([x, y]: Point): [number, number] => [x, sheet.h - y];
  // Flat foot, sloping shoulders: two stacked hulls, no sharp edge under the finger.
  const bars = pieces(sheet.lines, rules).map(({ a, b, w, h }) => {
    const at = (r: number, z: number, t: number) => [a, b].map((p) => Manifold.cylinder(t, r, r, 24).translate([...flip(p), z]));
    return Manifold.hull([...at(w / 2, top - sink, sink + h * 0.55), ...at(w / 2 - Math.min(0.3, w / 5), top, h)]);
  });
  const { r, h } = RULES.dot, R = (r * r + h * h) / (2 * h);
  const dome = Manifold.sphere(R, 32).translate([0, 0, h - R]).intersect(Manifold.cylinder(h + sink, r, r, 32).translate([0, 0, -sink]));
  const base = CrossSection.square([sheet.w - 6, sheet.h - 6]).offset(3, 'Round').translate([3, 3]).extrude(top);
  // The top left corner is cut off, so that hands know which way is up.
  const corner = Manifold.cube([12, 12, 9], true).rotate([0, 0, 45]).translate([0, sheet.h, 0]);
  let all = Manifold.union([base, ...bars, ...sheet.dots.map((p) => dome.translate([...flip(p), top]))]).subtract(corner);
  if (!plate) all = all.trimByPlane([0, 0, 1], top).translate([0, 0, -top]);
  const m = all.getMesh();
  const triangles = new Float32Array(m.triVerts.length * 3);
  m.triVerts.forEach((v, i) => { for (let k = 0; k < 3; k++) triangles[i * 3 + k] = m.vertProperties[v * m.numProp + k]; });
  return { triangles };
}

export function stl({ triangles }: Mesh): Uint8Array {
  const n = triangles.length / 9;
  const out = new DataView(new ArrayBuffer(84 + n * 50));
  out.setUint32(80, n, true);
  for (let t = 0; t < n; t++) for (let i = 0; i < 9; i++) out.setFloat32(84 + t * 50 + 12 + i * 4, triangles[t * 9 + i], true);
  return new Uint8Array(out.buffer);
}

export function readStl(bytes: Uint8Array): Mesh {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const n = v.getUint32(80, true);
  if (bytes.byteLength !== 84 + n * 50) throw new Error('not a whole STL');
  const triangles = new Float32Array(n * 9);
  for (let t = 0; t < n; t++) for (let i = 0; i < 9; i++) triangles[t * 9 + i] = v.getFloat32(84 + t * 50 + 12 + i * 4, true);
  return { triangles };
}
