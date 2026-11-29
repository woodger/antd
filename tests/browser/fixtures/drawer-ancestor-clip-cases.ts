import type { DrawerPortalCase } from './drawer-portal-cases';

interface DrawerAncestorClipCase extends DrawerPortalCase {
  points: readonly (readonly [number, number])[];
  svgClip?: string;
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
function definition(units: 'userSpaceOnUse' | 'objectBoundingBox', children: string) {
  return '<svg width="0" height="0" aria-hidden="true"><defs>'
    + `<clipPath id="drawer-portal-clip" clipPathUnits="${units}">${children}</clipPath>`
    + '</defs></svg>';
}

const compoundDefinition = '<svg width="310" height="140" viewBox="0 0 100 50" aria-hidden="true" '
  + 'style="position:absolute;pointer-events:none"><defs><g transform="translate(7 -5)">'
  + '<clipPath id="drawer-portal-clip" clipPathUnits="objectBoundingBox" '
  + 'transform="translate(.02 .05)">'
  + '<path clip-rule="evenodd" d="M.03 .15 H.90 V.72 H.03 Z M.20 .28 H.55 V.61 H.20 Z"/>'
  + '<ellipse cx=".36" cy=".42" rx=".07" ry=".13" transform="translate(.03 -.01)"/>'
  + '</clipPath></g></defs></svg>';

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
