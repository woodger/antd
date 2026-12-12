// Defines the reused shapes whose size and center come from the instance's CSS variables.

/** Gives the reference geometry smaller dimensions and a different center than the instance. */
export function roundClipInstance(
  id: string, tag: 'circle' | 'ellipse', transform: string, geometry: string
) {
  const radius = tag === 'circle' ? 'r:var(--clip-rx)' : 'rx:var(--clip-rx);ry:var(--clip-ry)';
  return '<svg width="180" height="80" viewBox="0 0 2 1" aria-hidden="true" '
    + 'style="position:absolute;pointer-events:none;--clip-x:.26px;--clip-y:.38px;'
    + '--clip-rx:.12px;--clip-ry:.17px"><defs>'
    + `<${tag} id="${id}-shape" transform="${transform}" `
    + `style="cx:var(--clip-x);cy:var(--clip-y);${radius}"/>`
    + `<clipPath id="${id}-clip" clipPathUnits="objectBoundingBox">`
    + `<use id="${id}-use" href="#${id}-shape" x=".04" y=".03" style="${geometry}"/>`
    + '</clipPath></defs></svg>';
}
