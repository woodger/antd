// Describes the shared screen points and live edits for the React and Svelte clipping fixtures.
import type { Page } from '@playwright/test';
import { roundClipInstance } from './dialog-svg-round-instance.ts';
import { readModalPixels, type ModalLocalLayoutCase } from './modal-local-layout-cases.ts';

type Point = readonly [number, number];
type ClipEdit = { target: string; clip: string }
  | { target: string; path: string }
  | { target: string; variables: Record<string, string> }
  | { target: string; scrollLeft: number };

interface ModalAncestorClipCase extends ModalLocalLayoutCase {
  points: readonly Point[];
  edit?: ClipEdit;
}

export const modalClipPaintStyle = `
  html, body { background: #fff !important; }
  .ant-modal, .ant-modal-container { background: #f00 !important; }
`;

export const modalAncestorClipCases: readonly ModalAncestorClipCase[] = [
  {
    name: 'clip-inset', width: 280, centered: true, maskPoint: [125, 145],
    hostStyle: 'transform:translateZ(0);clip-path:inset(0 300px 0 0)',
    points: [[625, 145], [125, 145], [330, 330], [510, 330], [25, 60]],
    edit: { target: '#local-modal-host', clip: 'inset(0 100px 0 0)' }
  },
  {
    name: 'clip-viewport', width: 280, centered: true, maskPoint: [140, 145],
    hostStyle: 'clip-path:inset(0 112px 0 0)',
    points: [[675, 150], [140, 145], [500, 400], [660, 400], [25, 60]],
    edit: { target: '#local-modal-host', clip: 'none' }
  },
  {
    name: 'clip-perspective', width: 280, centered: true, portal: true, maskPoint: [325, 163],
    frameStyle: 'position:fixed;inset:0;perspective:750px;clip-path:circle(185px at 340px 290px)',
    hostStyle: 'transform:rotateY(25deg) rotateZ(8deg);clip-path:inset(0 0 0 30px round 14px)',
    points: [[655, 252], [325, 163], [310, 308], [550, 317], [25, 60]]
  },
  {
    name: 'clip-svg', width: 280, centered: true, portal: true, customMask: true,
    maskPoint: [125, 145], hostStyle: 'transform:translateZ(0);clip-path:url(#local-modal-clip)',
    svgClip: `<svg width="0" height="0" aria-hidden="true">
      <clipPath id="local-modal-clip" clipPathUnits="objectBoundingBox">
        <path id="local-modal-clip-shape" clip-rule="evenodd"
          d="M0,0 H1 V1 H0 Z M.62,.03 H.91 V.35 H.62 Z"/>
      </clipPath>
    </svg>`,
    points: [[585, 165], [125, 145], [330, 330], [534, 330], [25, 60]],
    edit: { target: '#local-modal-clip-shape', path: 'M0,0 H1 V1 H0 Z M.8,.03 H.91 V.35 H.8 Z' }
  },
  {
    name: 'clip-svg-instance-ellipse', width: 280, centered: true, portal: true,
    maskPoint: [315, 252],
    frameStyle: 'position:fixed;left:150px;top:115px;width:650px;height:290px;perspective:740px;'
      + 'clip-path:url(#local-modal-clip)',
    hostStyle: 'left:15px;top:14px;width:650px;height:290px;transform:rotateY(32deg) rotateX(12deg)',
    svgClip: roundClipInstance('local-modal', 'ellipse', 'rotate(-24 .54 .44) scale(.92 .84)',
      '--clip-x:.61px;--clip-y:.51px;--clip-rx:.27px;--clip-ry:.12px'),
    points: [[315, 252], [378, 237], [436, 254], [515, 272], [554, 257], [618, 238], [549, 292]],
    edit: {
      target: '#local-modal-use',
      variables: { '--clip-x': '.38px', '--clip-y': '.47px', '--clip-rx': '.22px', '--clip-ry': '.19px' }
    }
  },
  {
    name: 'clip-svg-instance-diagonal', width: 280, centered: true, portal: true,
    maskPoint: [315, 280],
    frameStyle: 'position:fixed;left:150px;top:115px;width:650px;height:290px;perspective:740px;'
      + 'clip-path:url(#local-modal-clip)',
    hostStyle: 'left:15px;top:14px;width:650px;height:290px;transform:rotateY(32deg) rotateX(12deg)',
    svgClip: roundClipInstance('local-modal', 'ellipse', 'rotate(45 .5 .5)',
      '--clip-x:.52px;--clip-y:.47px;--clip-rx:.29px;--clip-ry:.11px'),
    points: [[315, 280], [378, 237], [436, 254], [503, 272], [554, 257], [618, 238], [549, 292]],
    edit: {
      target: '#local-modal-use',
      variables: { '--clip-x': '.39px', '--clip-y': '.56px', '--clip-rx': '.14px', '--clip-ry': '.22px' }
    }
  },
  {
    name: 'clip-overflow', width: 280, centered: true, maskPoint: [125, 145],
    frameStyle: 'position:fixed;left:0;top:0;width:490px;height:420px;overflow:hidden;transform:translateZ(0)',
    hostStyle: 'transform:translateZ(0)',
    points: [[560, 148], [125, 145], [340, 330], [520, 330], [340, 440], [70, 150]],
    edit: { target: '#local-modal-frame', scrollLeft: 100 }
  }
];

/** Updates the authored geometry without touching the modal, its portal, or its contents. */
export function editModalAncestorClip(edit: ClipEdit) {
  const target = document.querySelector<HTMLElement | SVGElement>(edit.target);
  if (!target) throw new Error(`Missing clip fixture ${edit.target}`);

  if ('clip' in edit) {
    target.style.clipPath = edit.clip;
  }
  else if ('path' in edit) {
    target.setAttribute('d', edit.path);
  }
  else if ('variables' in edit) {
    for (const [property, value] of Object.entries(edit.variables)) {
      target.style.setProperty(property, value);
    }
  }
  else {
    target.scrollLeft = edit.scrollLeft;
  }
}

/** Distinguishes the red panel and the shaded mask against the white page. */
export async function readModalClipPaint(page: Page, points: readonly Point[]) {
  const colors = await readModalPixels(page, points);
  return colors.map(([red, green, blue]) => {
    if (red > 230 && green < 40 && blue < 40) return 'panel';
    return red < 200 ? 'mask' : 'outside';
  });
}
