// Shares the physical wheel inputs and scroll observations with the pinned React capture.
import type { ModalLocalLayoutCase } from './modal-local-layout-cases.ts';

interface ModalLocalScrollCase extends ModalLocalLayoutCase {
  wheelPoint: readonly [number, number];
  outside: readonly [number, number];
}

export const modalLocalScrollCases: readonly ModalLocalScrollCase[] = [
  {
    name: 'scroll-centered', width: 280, centered: true, autoHeight: true, scrollBody: 480,
    hostStyle: 'transform:translateZ(0)', wheelPoint: [125, 225], maskPoint: [125, 145],
    outside: [530, 530]
  },
  {
    name: 'scroll-top', width: 280, centered: false, autoHeight: true, scrollBody: 420,
    hostStyle: 'transform:translateZ(0)', wheelPoint: [125, 195], maskPoint: [125, 145],
    outside: [530, 530]
  },
  {
    name: 'scroll-perspective', width: '50%', centered: true, portal: true, autoHeight: true,
    scrollBody: 430, frameStyle: 'position:fixed;inset:0;perspective:750px',
    hostStyle: 'transform:rotateY(25deg) rotateZ(8deg)', wheelPoint: [430, 165], maskPoint: [200, 220],
    outside: [530, 560]
  },
  {
    name: 'scroll-fixed-height', width: 280, centered: true, panelHeight: 520, scrollBody: 810,
    hostStyle: 'transform:translateZ(0)', wheelPoint: [125, 225], maskPoint: [125, 145],
    outside: [530, 530]
  }
];

/** Reads the border origin before projection rounding and the actual native scroll container. */
export function readModalLocalScroll() {
  const panel = document.querySelector<HTMLElement>('.ant-modal');
  const viewport = document.querySelector<HTMLElement>('.ant-modal-wrap, [data-ant-modal-scroll]')
    ?? panel?.closest('dialog');
  if (!panel || !viewport) throw new Error('Missing the local Modal scroll surface');

  const marker = document.createElement('i');
  marker.style.cssText = 'position:absolute;inset:0 auto auto 0;width:0;height:0;visibility:hidden';
  panel.append(marker);
  const { x, y } = marker.getBoundingClientRect();
  marker.remove();

  return {
    origin: [x, y].map(value => Math.round(value * 100) / 100),
    panelHeight: panel.offsetHeight,
    panelWidth: panel.offsetWidth,
    viewportHeight: viewport.clientHeight,
    scrollRange: Math.max(0, viewport.scrollHeight - viewport.clientHeight),
    scrollTop: viewport.scrollTop,
    pageScroll: window.scrollY
  };
}

/** Tests the end control at its physical center after a keyboard or wheel scroll. */
export function localModalEndIsVisible(node: HTMLElement) {
  const { left, top, width, height } = node.getBoundingClientRect();
  const target = document.elementFromPoint(left + width / 2, top + height / 2);
  return target === node || node.contains(target);
}
