import assert from 'node:assert/strict';
import test from 'node:test';
import {
  clampFabPosition,
  DEFAULT_FAB_POSITION,
  FAB_EDGE_MARGIN,
  FAB_ICON_SIZE,
  fabIconLeft,
  fabPositionFromPoint,
  isFabPosition,
} from '../../src/components/fab-position.ts';

const viewport = { width: 1280, height: 800 };

test('默认位置贴靠右上角', () => {
  assert.deepEqual(DEFAULT_FAB_POSITION, { anchor: 'right', inset: 24, top: 24 });
  assert.equal(
    fabIconLeft(DEFAULT_FAB_POSITION, viewport),
    1280 - 24 - FAB_ICON_SIZE,
  );
});

test('按图标中心所在半屏决定贴靠边', () => {
  assert.deepEqual(fabPositionFromPoint(100, 300, viewport), {
    anchor: 'left',
    inset: 100,
    top: 300,
  });
  assert.deepEqual(fabPositionFromPoint(1000, 300, viewport), {
    anchor: 'right',
    inset: 1280 - 1000 - FAB_ICON_SIZE,
    top: 300,
  });
});

test('位置被约束在视口内', () => {
  assert.deepEqual(fabPositionFromPoint(-50, -50, viewport), {
    anchor: 'left',
    inset: FAB_EDGE_MARGIN,
    top: FAB_EDGE_MARGIN,
  });
  assert.deepEqual(
    clampFabPosition({ anchor: 'right', inset: 5000, top: 5000 }, viewport),
    {
      anchor: 'right',
      inset: 1280 - FAB_ICON_SIZE - FAB_EDGE_MARGIN,
      top: 800 - FAB_ICON_SIZE - FAB_EDGE_MARGIN,
    },
  );
});

test('校验存储中的位置数据', () => {
  assert.equal(isFabPosition({ anchor: 'left', inset: 10, top: 20 }), true);
  assert.equal(isFabPosition({ anchor: 'top', inset: 10, top: 20 }), false);
  assert.equal(isFabPosition({ anchor: 'left', inset: Number.NaN, top: 1 }), false);
  assert.equal(isFabPosition(null), false);
});
