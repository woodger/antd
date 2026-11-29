// Reconstructs a CSS plane from its painted corners for projection into the native top layer.
export interface PopupPlanePoint { x: number; y: number; }

/** Includes the perspective terms for a square with the given side length in CSS pixels. */
export function getPopupPlaneProjection(
  points: readonly [PopupPlanePoint, PopupPlanePoint, PopupPlanePoint, PopupPlanePoint],
  unit = 100
) {
  const [a, b, c, d] = points;
  const dx1 = b.x - c.x;
  const dx2 = d.x - c.x;
  const dx3 = a.x - b.x + c.x - d.x;
  const dy1 = b.y - c.y;
  const dy2 = d.y - c.y;
  const dy3 = a.y - b.y + c.y - d.y;
  const denominator = dx1 * dy2 - dx2 * dy1;
  const g = denominator ? (dx3 * dy2 - dx2 * dy3) / denominator : 0;
  const h = denominator ? (dx1 * dy3 - dx3 * dy1) / denominator : 0;
  const x = [(b.x - a.x + g * b.x) / unit, (d.x - a.x + h * d.x) / unit, a.x];
  const y = [(b.y - a.y + g * b.y) / unit, (d.y - a.y + h * d.y) / unit, a.y];

  // CSS matrix3d is column-major. The last row supplies the perspective denominator.
  return [x[0], y[0], 0, g / unit, x[1], y[1], 0, h / unit,
    0, 0, 1, 0, x[2], y[2], 0, 1];
}
