import type { DrawerPortalCase } from './drawer-portal-cases';

interface DrawerOverflowCase extends DrawerPortalCase {
  points: readonly (readonly [number, number])[];
  steps: readonly number[];
}

const frame = 'position:fixed;left:150px;top:115px;width:705px;height:170px';
const host = 'position:absolute;left:22px;top:66px';
const points = [[60, 81], [60, 155], [60, 175], [60, 215]] as const;

export const drawerOverflowCases: readonly DrawerOverflowCase[] = [
  {
    name: 'nested-scrollport',
    mode: 'inline',
    frame: `${frame};overflow:auto`,
    host,
    scroll: 62,
    points,
    steps: [0, 62]
  },
  {
    name: 'rotated-scrollport',
    mode: 'inline',
    frame: `${frame};overflow:auto;transform-origin:0 0;transform:rotate(11deg)`,
    host,
    scroll: 62,
    points,
    steps: [0, 62]
  },
  {
    name: 'clip-margin',
    mode: 'inline',
    frame: `${frame};overflow:clip;overflow-clip-margin:14px`,
    host,
    points: [[60, 81], [60, 169], [60, 177], [60, 190]],
    steps: [0]
  },
  {
    name: 'intervening-static-overflow',
    mode: 'inline',
    frame: `${frame};height:440px`,
    host: 'position:static;width:490px;height:154px;overflow:hidden',
    points: [[60, 81], [60, 146], [60, 175], [60, 215]],
    steps: [0]
  },
  {
    name: 'overflow-rounded',
    mode: 'inline',
    frame: `${frame};overflow:hidden;border-radius:32px`,
    host: 'position:absolute;left:0;top:0',
    points: [[5, 4], [25, 14], [8, 165], [39, 165], [60, 175]],
    steps: [0]
  },
  {
    name: 'vertical-overflow-clip',
    mode: 'inline',
    frame: `${frame};width:190px;overflow-y:clip;border-radius:32px`,
    host: 'position:absolute;left:0;top:0',
    points: [[5, 4], [26, 16], [211, 110], [211, 166], [211, 176]],
    steps: [0]
  },
  {
    name: 'static-perspective-overflow',
    mode: 'inline',
    outer: 'position:fixed;left:150px;top:115px;width:705px;perspective:900px',
    frame: 'width:650px;height:170px;overflow:hidden;margin:17px;'
      + 'border-radius:calc(4% + 12px) 17px;transform-style:flat',
    host: 'position:relative;left:24px;top:24px;transform:rotateY(21deg) rotateX(7deg)',
    points: [[48, 54], [65, 112], [75, 176], [75, 199], [108, 218]],
    steps: [0]
  },
  {
    name: 'intersecting-scrollports',
    mode: 'inline',
    frame: `${frame};width:510px;overflow:clip;overflow-clip-margin:content-box 11px;padding:17px`,
    host: 'position:absolute;left:25px;top:38px;width:558px;border:4px solid;overflow:hidden',
    style: 'width:565px;height:270px;left:-30px',
    size: 90,
    points: [[3, 76], [32, 81], [85, 181], [508, 132], [523, 88], [542, 87], [85, 212]],
    steps: [0]
  },
  {
    name: 'authored-circle',
    mode: 'inline',
    frame: `${frame};overflow:auto`,
    host,
    size: 160,
    style: 'clip-path:circle(161px at 41% 50%)',
    scroll: 62,
    points: [[50, 90], [172, 100], [220, 145], [250, 162], [260, 190], [411, 123]],
    steps: [0, 62]
  },
  {
    name: 'authored-content-box',
    mode: 'inline',
    frame: `${frame};overflow:auto`,
    host,
    size: 160,
    style: 'border:12px solid transparent;padding:30px;'
      + 'clip-path:circle(164px at 68% 46%) content-box',
    points: [[255, 162], [270, 162], [280, 159], [315, 145], [315, 185], [460, 154]],
    steps: [0]
  },
  {
    name: 'rtl-scrollbar-gutter',
    mode: 'inline',
    frame: `${frame};width:560px;direction:rtl;overflow:auto;scrollbar-gutter:stable;`
      + 'border-left:6px solid transparent',
    host: 'position:absolute;left:-15px;top:36px',
    size: 84,
    scroll: 60,
    points: [[-12, 68], [-5, 68], [3, 68], [20, 68], [220, 165], [220, 180]],
    steps: [0, 60]
  }
];
