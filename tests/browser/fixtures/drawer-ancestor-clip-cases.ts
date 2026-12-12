import type { DrawerPortalCase } from './drawer-portal-cases';
import { roundClipInstance } from './dialog-svg-round-instance.ts';

interface DrawerAncestorClipCase extends DrawerPortalCase {
  points: readonly (readonly [number, number])[];
  svgClip?: string;
  instanceUpdate?: Readonly<Record<string, string>>;
}

const frame = 'position:fixed;left:150px;top:115px;width:705px;height:420px';
const host = 'position:absolute;left:22px;top:66px';
const svgClip = 'clip-path:url("#drawer-portal-clip")';
const svgPerspectiveFrame = `width:650px;height:290px;position:relative;perspective:740px;${svgClip}`;
const perspectiveWorld = 'position:fixed;left:150px;top:115px;width:705px;perspective:740px';
const tiltedHost = 'position:absolute;left:15px;top:14px;'
  + 'transform:rotateY(32deg) rotateX(12deg);overflow:visible';
const outsideHost = 'position:absolute;left:-55px;top:18px;transform:translateZ(0);overflow:visible';
const extentPoints = [[112, 225], [147, 225], [178, 225], [285, 225], [442, 225], [285, 355]] as const;
const standardPolygon = '<polygon points=".065,.18 .73,.1 .88,.7 .15,.58"/>';

/** Shares the trusted clip definition between the browser fixture and the upstream capture. */
function definition(units: 'userSpaceOnUse' | 'objectBoundingBox', children: string, attributes = '') {
  const extra = attributes ? ` ${attributes}` : '';
  return '<svg width="0" height="0" aria-hidden="true"><defs>'
    + `<clipPath id="drawer-portal-clip" clipPathUnits="${units}"${extra}>${children}</clipPath>`
    + '</defs></svg>';
}

const compoundDefinition = '<svg width="310" height="140" viewBox="0 0 100 50" aria-hidden="true" '
  + 'style="position:absolute;pointer-events:none"><defs><g transform="translate(7 -5)">'
  + '<clipPath id="drawer-portal-clip" clipPathUnits="objectBoundingBox" '
  + 'transform="translate(.02 .05)">'
  + '<path clip-rule="evenodd" d="M.03 .15 H.90 V.72 H.03 Z M.20 .28 H.55 V.61 H.20 Z"/>'
  + '<ellipse cx=".36" cy=".42" rx=".07" ry=".13" transform="translate(.03 -.01)"/>'
  + '</clipPath></g></defs></svg>';

const reusedDefinition = '<svg width="180" height="80" viewBox="0 0 2 1" aria-hidden="true" '
  + 'style="position:absolute;pointer-events:none"><defs><g transform="translate(8 12)">'
  + '<polygon id="drawer-portal-shape" points=".065,.18 .73,.1 .88,.7 .15,.58" '
  + 'transform="translate(.02 .06)"/></g><g transform="translate(3 10)">'
  + '<clipPath id="drawer-portal-clip" clipPathUnits="objectBoundingBox" transform="translate(11 -5)">'
  + '<use href="#drawer-portal-shape" x=".02" y=".03" transform="scale(.94)"/>'
  + '</clipPath></g></defs></svg>';

const reusedWindingDefinition = '<svg width="180" height="80" viewBox="0 0 2 1" aria-hidden="true" '
  + 'style="position:absolute;pointer-events:none"><defs>'
  + '<path id="drawer-portal-shape" d="M.03 .08 H.73 V.65 H.03 Z M.20 .23 H.45 V.51 H.20 Z"/>'
  + '<clipPath id="drawer-portal-clip" clipPathUnits="objectBoundingBox" clip-rule="evenodd">'
  + '<use href="#drawer-portal-shape" x="7%" y="10%"/>'
  + '</clipPath></defs></svg>';

/** Uses the same rectangular definition with different CSS geometry on its instance. */
function instanceRectDefinition(transform: string, translation = '', corners = '') {
  return '<svg width="180" height="80" viewBox="0 0 2 1" aria-hidden="true" '
    + 'style="position:absolute;pointer-events:none;--vertical:.24px;--corner:.16px;--rect-x:.10px;--rect-width:.40px"><defs>'
    + '<rect id="drawer-portal-shape" y=".14" height=".56" '
    + `transform="${transform}" style="x:var(--rect-x);width:var(--rect-width);${corners}"/>`
    + '<clipPath id="drawer-portal-clip" clipPathUnits="objectBoundingBox">'
    + `<use href="#drawer-portal-shape" id="drawer-portal-use" ${translation} `
    + 'style="--rect-x:.40px;--rect-width:.30px"/></clipPath></defs></svg>';
}

/** Changes the instance without editing or replacing its referenced rectangle. */
export function updateDrawerSVGInstance(node: SVGUseElement, declarations?: Readonly<Record<string, string>>) {
  const update = declarations ?? { '--rect-x': '.17px', '--rect-width': '.31px' };
  for (const [property, value] of Object.entries(update)) {
    node.style.setProperty(property, value);
  }
}

const nestedChildDefinition = '<svg width="0" height="0" aria-hidden="true"><defs>'
  + '<clipPath id="drawer-portal-child" clipPathUnits="objectBoundingBox">'
  + '<rect x=".28" y=".10" width=".42" height=".63"/></clipPath>'
  + '<clipPath id="drawer-portal-clip" clipPathUnits="objectBoundingBox">'
  + '<polygon points=".065,.18 .73,.1 .88,.7 .15,.58" clip-path="url(#drawer-portal-child)"/>'
  + '<ellipse cx=".28" cy=".48" rx=".04" ry=".06"/>'
  + '</clipPath></defs></svg>';

const nestedResourceDefinition = '<svg width="0" height="0" aria-hidden="true"><defs>'
  + '<clipPath id="drawer-portal-end" clipPathUnits="objectBoundingBox">'
  + '<rect x=".24" y=".32" width=".64" height=".49"/></clipPath>'
  + '<clipPath id="drawer-portal-middle" clipPathUnits="userSpaceOnUse" clip-path="url(#drawer-portal-end)">'
  + '<rect x="135" y="45" width="390" height="128"/></clipPath>'
  + '<clipPath id="drawer-portal-clip" clipPathUnits="objectBoundingBox" '
  + 'clip-path="url(#drawer-portal-middle)" transform="translate(34 -14)">'
  + '<rect x=".10" y=".10" width=".65" height=".66"/>'
  + '</clipPath></defs></svg>';

const nestedCSSDefinition = definition('objectBoundingBox',
  '<rect x=".13" y=".13" width=".67" height=".62" transform="translate(.04 .05)" '
  + 'style="clip-path:inset(9% 33% 20% 17%) fill-box"/>');

const clippedUseDefinition = '<svg width="0" height="0" aria-hidden="true"><defs>'
  + '<clipPath id="drawer-portal-shape-clip" clipPathUnits="objectBoundingBox">'
  + '<rect x=".13" y=".12" width=".72" height=".84"/></clipPath>'
  + '<clipPath id="drawer-portal-use-clip" clipPathUnits="objectBoundingBox">'
  + '<rect x=".25" y=".19" width=".71" height=".73"/></clipPath>'
  + '<polygon id="drawer-portal-shape" points=".065,.18 .73,.1 .88,.7 .15,.58" '
  + 'clip-path="url(#drawer-portal-shape-clip)"/>'
  + '<clipPath id="drawer-portal-clip" clipPathUnits="objectBoundingBox">'
  + '<use href="#drawer-portal-shape" x=".05" y=".06" clip-path="url(#drawer-portal-use-clip)"/>'
  + '</clipPath></defs></svg>';

export const drawerAncestorClipCases: readonly DrawerAncestorClipCase[] = [
  {
    name: 'ancestor-inset',
    mode: 'inline',
    frame: `${frame};clip-path:inset(0 0 250px)`,
    host,
    size: 180,
    points: [[210, 235], [210, 325], [210, 400], [695, 235], [695, 325]]
  },
  {
    name: 'ancestor-static-inset',
    mode: 'inline',
    frame: `${frame};height:440px`,
    host: 'position:static;width:490px;height:154px;overflow:visible;clip-path:inset(20px 0 30px)',
    size: 180,
    points: [[220, 195], [220, 250], [220, 128], [220, 320], [658, 196]]
  },
  {
    name: 'ancestor-fixed-inset',
    mode: 'local',
    host: 'overflow:visible;clip-path:inset(20px 30px 60px 20px)',
    size: 480,
    points: [[210, 235], [210, 355], [100, 235], [815, 235], [735, 235]]
  },
  {
    name: 'ancestor-padding-box',
    mode: 'provider',
    frame: `${frame};width:520px;height:240px;border:8px solid;`
      + 'border-radius:72px 18px;clip-path:padding-box',
    host: 'position:absolute;left:0;top:0;overflow:visible;transform:translateZ(0)',
    size: 220,
    points: [[165, 134], [188, 152], [220, 140], [178, 300], [650, 339], [637, 242]]
  },
  {
    name: 'ancestor-rotated-content-box',
    mode: 'inline',
    frame: `${frame};width:610px;height:350px;border:9px solid;padding:15px 60px 50px 25px;`
      + 'transform-origin:0 0;transform:rotate(13deg) scale(.94,1.04);'
      + 'clip-path:ellipse(52% 36% at 42% 53%) content-box',
    host: 'position:absolute;left:3px;top:0;overflow:visible',
    size: 270,
    points: [[175, 285], [248, 330], [265, 222], [355, 258], [430, 365], [505, 376], [525, 270]]
  },
  {
    name: 'ancestor-path-stack',
    mode: 'inline',
    outer: 'position:fixed;left:156px;top:122px;width:620px;height:310px;'
      + 'clip-path:path(evenodd, "M0 0 H620 V310 H0 Z M105 90 H240 V195 H105 Z")',
    frame: 'width:570px;height:280px;position:relative;'
      + 'overflow:clip;clip-path:inset(10px 45px 22px 24px round 18px)',
    host: 'position:absolute;left:10px;top:18px;width:595px;overflow:visible',
    style: 'clip-path:polygon(0 6%, 95% 6%, 95% 95%, 0 95%)',
    size: 200,
    points: [[183, 132], [223, 194], [284, 240], [389, 233], [225, 342], [620, 247], [689, 240]]
  },
  {
    name: 'ancestor-svg',
    mode: 'local',
    frame: `${frame};${svgClip}`,
    host: 'position:absolute;left:0;top:18px;transform:translateZ(0);overflow:visible',
    svgClip: definition('objectBoundingBox', standardPolygon),
    size: 180,
    points: [[172, 175], [230, 235], [210, 395], [740, 260], [748, 410], [403, 190]]
  },
  {
    name: 'ancestor-svg-user-extent',
    mode: 'local',
    frame: `${frame};${svgClip}`,
    host: outsideHost,
    svgClip: definition('userSpaceOnUse', '<polygon points="-64,35 290,35 290,235 -64,235"/>'),
    size: 180,
    points: extentPoints
  },
  {
    name: 'ancestor-svg-object-extent',
    mode: 'local',
    frame: `${frame};${svgClip}`,
    host: outsideHost,
    svgClip: definition('objectBoundingBox', '<polygon points="-.09,.09 .42,.09 .42,.56 -.09,.56"/>'),
    size: 180,
    points: extentPoints
  },
  {
    name: 'ancestor-svg-perspective',
    mode: 'inline',
    outer: perspectiveWorld,
    frame: svgPerspectiveFrame,
    host: tiltedHost,
    svgClip: definition('objectBoundingBox', standardPolygon),
    size: 238,
    points: [[215, 167], [315, 233], [270, 240], [440, 233], [553, 235], [552, 310], [180, 197], [620, 325]]
  },
  {
    name: 'ancestor-svg-perspective-compound',
    mode: 'inline',
    outer: perspectiveWorld,
    frame: svgPerspectiveFrame,
    host: tiltedHost,
    svgClip: compoundDefinition,
    size: 238,
    points: [[250, 204], [312, 240], [410, 249], [389, 279], [439, 250], [553, 235], [555, 343]]
  },
  {
    name: 'ancestor-svg-perspective-use',
    mode: 'inline',
    outer: perspectiveWorld,
    frame: svgPerspectiveFrame,
    host: tiltedHost,
    svgClip: reusedDefinition,
    size: 238,
    points: [
      [215, 167], [315, 233], [270, 240], [440, 233], [553, 235],
      [552, 310], [180, 197], [620, 325], [546, 278]
    ]
  },
  {
    name: 'ancestor-svg-use-winding',
    mode: 'inline',
    outer: perspectiveWorld,
    frame: svgPerspectiveFrame,
    host: tiltedHost,
    svgClip: reusedWindingDefinition,
    size: 238,
    points: [[240, 205], [287, 211], [342, 261], [365, 229], [527, 221], [549, 309], [631, 331]]
  },
  {
    name: 'ancestor-svg-nested-child',
    mode: 'inline',
    outer: perspectiveWorld,
    frame: svgPerspectiveFrame,
    host: tiltedHost,
    svgClip: nestedChildDefinition,
    size: 238,
    points: [[215, 167], [315, 233], [332, 254], [270, 240], [440, 233], [553, 235], [552, 310]]
  },
  {
    name: 'ancestor-svg-nested-resource',
    mode: 'inline',
    outer: perspectiveWorld,
    frame: svgPerspectiveFrame,
    host: tiltedHost,
    svgClip: nestedResourceDefinition,
    size: 238,
    points: [[305, 212], [335, 215], [440, 233], [552, 235], [642, 235], [552, 289], [466, 286]]
  },
  {
    name: 'ancestor-svg-resource-transform',
    mode: 'inline',
    outer: perspectiveWorld,
    frame: svgPerspectiveFrame,
    host: tiltedHost,
    svgClip: definition('objectBoundingBox', '<rect x=".10" y=".10" width=".65" height=".66"/>',
      'transform="translate(34 -14)"'),
    size: 238,
    points: [[240, 210], [260, 210], [370, 260], [553, 235], [552, 309], [505, 331]]
  },
  {
    name: 'ancestor-svg-resource-css-transform',
    mode: 'inline',
    outer: perspectiveWorld,
    frame: svgPerspectiveFrame,
    host: tiltedHost,
    svgClip: definition('objectBoundingBox', '<rect x=".10" y=".10" width=".40" height=".40"/>',
      'style="translate:34px -14px;rotate:5deg;scale:1.03 .98;transform-origin:0 0"'),
    size: 238,
    points: [[225, 191], [249, 202], [312, 200], [490, 230], [519, 234], [465, 266], [338, 263]]
  },
  {
    name: 'ancestor-svg-nested-css',
    mode: 'inline',
    outer: perspectiveWorld,
    frame: svgPerspectiveFrame,
    host: tiltedHost,
    svgClip: nestedCSSDefinition,
    size: 238,
    points: [[250, 215], [299, 227], [345, 229], [548, 233], [524, 260], [392, 296], [446, 276]]
  },
  {
    name: 'ancestor-svg-nested-use',
    mode: 'inline',
    outer: perspectiveWorld,
    frame: svgPerspectiveFrame,
    host: tiltedHost,
    svgClip: clippedUseDefinition,
    size: 238,
    points: [[305, 230], [378, 253], [520, 240], [543, 253], [545, 313], [595, 305], [636, 245]]
  },
  {
    name: 'ancestor-svg-instance-rect',
    mode: 'inline',
    outer: perspectiveWorld,
    frame: svgPerspectiveFrame,
    host: tiltedHost,
    svgClip: instanceRectDefinition('translate(0 0)'),
    size: 238,
    points: [[315, 233], [370, 240], [420, 243], [480, 238], [535, 245], [550, 310], [615, 265]]
  },
  {
    name: 'ancestor-svg-instance-rect-rounded',
    mode: 'inline',
    outer: perspectiveWorld,
    frame: svgPerspectiveFrame,
    host: tiltedHost,
    svgClip: instanceRectDefinition('translate(0 0)', '', 'rx:var(--corner);ry:.24px'),
    instanceUpdate: { '--rect-x': '.17px', '--rect-width': '.31px', '--corner': '.02px' },
    size: 238,
    points: [[279, 180], [421, 177], [460, 232], [480, 238], [535, 245], [580, 301], [595, 190]]
  },
  {
    name: 'ancestor-svg-instance-rect-radius',
    mode: 'inline',
    outer: perspectiveWorld,
    frame: svgPerspectiveFrame,
    host: tiltedHost,
    svgClip: instanceRectDefinition('translate(0 0)', '', 'rx:var(--corner);ry:var(--vertical)'),
    instanceUpdate: { '--corner': '.21px', '--vertical': '.035px' },
    size: 238,
    points: [[426, 183], [430, 175], [460, 232], [480, 238], [535, 245], [580, 301], [595, 190]]
  },
  {
    name: 'ancestor-svg-instance-rect-stylesheet',
    mode: 'inline',
    outer: perspectiveWorld,
    frame: svgPerspectiveFrame,
    host: tiltedHost,
    svgClip: '<style>#drawer-portal-shape { rx: calc(var(--corner) * 1.2); '
      + 'ry: min(var(--vertical), .25px) }</style>' + instanceRectDefinition('translate(0 0)'),
    instanceUpdate: { '--vertical': '.03px' },
    size: 238,
    points: [[426, 183], [430, 175], [460, 232], [480, 238], [535, 245], [580, 301], [595, 190]]
  },
  {
    name: 'ancestor-svg-instance-rect-diagonal',
    mode: 'inline',
    outer: perspectiveWorld,
    frame: svgPerspectiveFrame,
    host: tiltedHost,
    svgClip: instanceRectDefinition('rotate(45 .50 .42)', '', 'rx:calc(var(--corner) / 2)'),
    instanceUpdate: { '--rect-x': '.25px', '--rect-width': '.21px', '--corner': '.12px' },
    size: 238,
    points: [[370, 240], [315, 214], [420, 243], [480, 238], [535, 245], [550, 310], [615, 265]]
  },
  {
    name: 'ancestor-svg-instance-ellipse-diagonal',
    mode: 'inline',
    outer: perspectiveWorld,
    frame: svgPerspectiveFrame,
    host: tiltedHost,
    svgClip: roundClipInstance('drawer-portal', 'ellipse', 'rotate(45 .5 .5)',
      '--clip-x:.52px;--clip-y:.47px;--clip-rx:.29px;--clip-ry:.11px'),
    instanceUpdate: { '--clip-x': '.39px', '--clip-y': '.56px', '--clip-rx': '.14px', '--clip-ry': '.22px' },
    size: 238,
    points: [[378, 237], [319, 240], [436, 254], [515, 272], [554, 257], [618, 238], [549, 292]]
  },
  {
    name: 'ancestor-svg-instance-rect-rotated',
    mode: 'inline',
    outer: perspectiveWorld,
    frame: svgPerspectiveFrame,
    host: tiltedHost,
    svgClip: instanceRectDefinition('rotate(18 .50 .42)', 'x=".05" y=".02"'),
    size: 238,
    points: [[315, 233], [370, 240], [420, 243], [480, 238], [535, 245], [550, 310], [615, 265]]
  },
  {
    name: 'ancestor-svg-instance-circle',
    mode: 'inline',
    outer: perspectiveWorld,
    frame: svgPerspectiveFrame,
    host: tiltedHost,
    svgClip: roundClipInstance('drawer-portal', 'circle', 'rotate(45 .53 .47)',
      '--clip-x:.52px;--clip-y:.42px;--clip-rx:.23px'),
    instanceUpdate: { '--clip-x': '.36px', '--clip-y': '.52px', '--clip-rx': '.26px' },
    size: 238,
    points: [[300, 233], [404, 212], [451, 232], [486, 268], [549, 252], [605, 244], [525, 307]]
  },
  {
    name: 'ancestor-svg-instance-ellipse',
    mode: 'inline',
    outer: perspectiveWorld,
    frame: svgPerspectiveFrame,
    host: tiltedHost,
    svgClip: roundClipInstance('drawer-portal', 'ellipse', 'rotate(-24 .54 .44) scale(.92 .84)',
      '--clip-x:.61px;--clip-y:.51px;--clip-rx:.27px;--clip-ry:.12px'),
    instanceUpdate: { '--clip-x': '.38px', '--clip-y': '.47px', '--clip-rx': '.22px', '--clip-ry': '.19px' },
    size: 238,
    points: [[315, 252], [378, 237], [436, 254], [515, 272], [554, 257], [618, 238], [549, 292]]
  },
  {
    name: 'ancestor-perspective-inset',
    mode: 'inline',
    outer: 'position:fixed;left:150px;top:115px;width:705px;perspective:740px',
    frame: 'width:650px;height:290px;position:relative;perspective:740px;'
      + 'clip-path:inset(40px 45px 100px 35px round 30px)',
    host: 'position:absolute;left:15px;top:14px;'
      + 'transform:rotateY(32deg) rotateX(12deg);overflow:visible',
    size: 238,
    points: [[187, 160], [215, 167], [230, 298], [267, 311], [330, 200], [552, 235], [552, 310]]
  },
  {
    name: 'ancestor-perspective-ellipse',
    mode: 'inline',
    outer: 'position:fixed;left:157px;top:117px;width:720px;perspective:750px',
    frame: 'width:640px;height:320px;position:relative;perspective:740px;'
      + 'clip-path:ellipse(49% 31% at 52% 43%)',
    host: 'position:absolute;left:35px;top:11px;'
      + 'transform:rotateY(-32deg) rotateX(8deg);overflow:visible',
    size: 235,
    points: [[270, 195], [270, 256], [275, 315], [393, 154], [393, 168], [556, 222], [641, 301]]
  },
  {
    name: 'ancestor-perspective-path-hole',
    mode: 'inline',
    outer: 'position:fixed;left:150px;top:115px;width:705px;perspective:740px',
    frame: 'width:650px;height:290px;position:relative;perspective:740px;'
      + 'clip-path:path(evenodd, "M35 40 H605 V190 H35 Z M145 80 H270 V145 H145 Z")',
    host: 'position:absolute;left:15px;top:14px;'
      + 'transform:rotateY(32deg) rotateX(12deg);overflow:visible',
    size: 238,
    points: [[215, 167], [315, 233], [270, 240], [440, 233], [553, 235], [552, 310]]
  },
  {
    name: 'ancestor-body-portal',
    mode: 'body',
    host: 'clip-path:inset(40%);overflow:visible',
    size: 380,
    points: [[167, 188], [200, 301], [385, 245], [580, 360], [1050, 435]]
  }
];
