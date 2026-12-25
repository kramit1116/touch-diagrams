import { expect, test } from 'vitest';
import { triangle } from '../src/core/templates';
import { layout } from '../src/core/layout';
import { describe as listed, messages, under } from '../src/core/words';

const said = (C: [number, number], A: [number, number] = [60, 82]) => {
  const sheet = layout(triangle({ A, C }));
  return { sheet, onward: listed(sheet, 'hi').find((d) => d.id === 'onward')!.text, told: messages(sheet, 'hi').map((m) => m.text).join(' ') };
};

test('a carried-on base that comes out whole is not called dashed', () => {
  const short = said([20, 20]);
  expect(short.onward).not.toContain('टूटी');
  expect(short.told).not.toContain('आधार को टूटी रेखा');
  expect(under(short.sheet, [30, 82], 'hi')).not.toContain('टूटी');
});

test('a long one, with gaps under glue as on the plate, still is', () => {
  const long = said([8, 20], [90, 82]);
  expect(long.onward).toContain('टूटी रेखा');
  expect(long.told).toContain('टूटी रेखा से');
});

test('the ready triangle keeps its dashed height', () => {
  expect(listed(layout(triangle()), 'en').find((d) => d.id === 'height')!.text).toContain('dashed');
});
