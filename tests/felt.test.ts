import { describe, expect, it } from 'vitest';
import { felt, type Field } from '../src/core/heights';

/** Upright bars `width` mm wide and as far apart: how much of the swing between bar and gap is left to the finger. */
function swing(width: number) {
  const res = 0.25, W = 120, H = 40, z = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) z[y * W + x] = Math.floor((x * res) / width) % 2 === 0 ? 1 : 0;
  const out: Field = felt({ z, W, H, res });
  const row = [...out.z.slice((H / 2) * W + 30, (H / 2) * W + 90)];
  return Math.max(...row) - Math.min(...row);
}

describe('the fingertip', () => {
  it('still tells braille dots apart, and melts anything finer', () => {
    expect(swing(1.25)).toBeGreaterThan(0.15);
    expect(swing(1.25)).toBeLessThan(0.3);
    expect(swing(1)).toBeLessThan(0.1);
    expect(swing(0.5)).toBeLessThan(0.01);
    expect(swing(3)).toBeGreaterThan(0.8);
  });
});
