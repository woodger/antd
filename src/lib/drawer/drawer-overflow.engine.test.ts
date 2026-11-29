import { describe, expect, it } from 'vitest';
import { clipDrawerPolygon, drawerClipCorners, fitDrawerClipBox } from './drawer-overflow.engine';

describe('Drawer overflow geometry', () => {
  it('finds a local box origin from its perspective-transformed bounds', () => {
    const matrix = [
      1.09, -0.12, 0, 0.00031,
      0.27, 0.88, 0, -0.00027,
      0, 0, 1, 0,
      120, 67, 0, 1
    ];
    const bounds = {
      left: 224.96892694379227,
      top: 39.610141861191074,
      right: 682.153962291281,
      bottom: 238.05022399408162
    };

    const origin = fitDrawerClipBox(matrix, bounds, 450, 150);

    expect(origin?.x).toBeCloseTo(87, 8);
    expect(origin?.y).toBeCloseTo(49, 8);
  });

  it('clips a reflected scrollport only on the selected axis', () => {
    const window = drawerClipCorners({ left: 0, top: 0, right: 800, bottom: 600 });
    const reflected = [
      { x: 310, y: 75 }, { x: 40, y: 75 }, { x: 40, y: 360 }, { x: 310, y: 360 }
    ];

    const points = clipDrawerPolygon(window, reflected, 'y');

    expect(points).toHaveLength(4);
    expect(new Set(points.map(point => point.x))).toEqual(new Set([0, 800]));
    expect(new Set(points.map(point => Math.round(point.y)))).toEqual(new Set([75, 360]));
  });

  it('returns an empty intersection for disjoint overflow boundaries', () => {
    const drawer = drawerClipCorners({ left: 30, top: 340, right: 520, bottom: 610 });
    const scrollport = drawerClipCorners({ left: 0, top: 115, right: 705, bottom: 285 });

    expect(clipDrawerPolygon(drawer, scrollport)).toEqual([]);
  });
});
