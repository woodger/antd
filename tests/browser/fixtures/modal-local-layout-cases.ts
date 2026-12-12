// Keeps the physical inputs shared by the React capture and the Svelte regression.
import type { Page } from '@playwright/test';

export interface ModalLocalLayoutCase {
  name: string;
  hostStyle?: string;
  frameStyle?: string;
  width: number | string;
  centered: boolean;
  portal?: boolean;
  customMask?: boolean;
  autoHeight?: boolean;
  panelHeight?: number;
  scrollBody?: number;
  svgClip?: string;
  liveHostStyle?: string;
  maskPoint: [number, number];
}

export const modalLocalLayoutViewport = { width: 1200, height: 780 };
export const modalLocalLayoutHost = 'position:fixed;left:110px;top:130px;width:640px;height:340px;';
export const modalLocalLayoutOutsidePoint = [25, 60] as const;
export const modalLocalLayoutMovedPoint = [365, 220] as const;
export const modalLocalLayoutHeight = 160;

export const modalLocalLayoutCases: readonly ModalLocalLayoutCase[] = [
  { name: 'viewport', width: 280, centered: true, maskPoint: [125, 145] },
  {
    name: 'inline', hostStyle: 'transform:translateZ(0)', width: 280, centered: true,
    maskPoint: [125, 145]
  },
  {
    name: 'portal', hostStyle: 'transform:translateZ(0)', width: '50%', centered: true,
    portal: true, maskPoint: [125, 145],
    liveHostStyle: 'left:345px;width:510px;transform:translateY(65px)'
  },
  {
    name: 'top', hostStyle: 'transform-origin:0 0;transform:scale(.8,.9)', width: 280,
    centered: false, maskPoint: [125, 145]
  },
  {
    name: 'rotated', hostStyle: 'transform:rotate(14deg)', width: 280, centered: true,
    customMask: true, maskPoint: [430, 155]
  },
  {
    name: 'perspective', frameStyle: 'position:fixed;inset:0;perspective:750px',
    hostStyle: 'transform:rotateY(25deg) rotateZ(8deg)', width: 280, centered: true,
    maskPoint: [430, 165]
  },
  {
    name: 'zoom', hostStyle: 'transform:translateZ(0);zoom:1.25', width: 280, centered: true,
    maskPoint: [155, 180]
  },
  {
    name: 'natural', hostStyle: 'transform:translateZ(0)', width: 280, centered: true,
    autoHeight: true, maskPoint: [125, 145]
  }
];

/** Reads the panel's painted border box in either runtime. */
export function readModalLocalLayout() {
  const panel = document.querySelector('.ant-modal');
  if (!panel) {
    throw new Error('Missing local Modal panel');
  }

  const { x, y, width, height } = panel.getBoundingClientRect();
  return [x, y, width, height].map(value => Math.round(value * 100) / 100);
}

/** Samples the mask at neutral background points without keeping any images on disk. */
export async function readModalMaskPaint(page: Page, points: readonly (readonly [number, number])[]) {
  const colors = await readModalPixels(page, points);
  return colors.map(([red]) => red < 200);
}

/** Samples the actual painted surfaces independently of the overlay's DOM composition. */
export async function readModalPixels(page: Page, points: readonly (readonly [number, number])[]) {
  const screenshot = await page.screenshot({ scale: 'css' });
  const png = screenshot.toString('base64');
  return page.evaluate(async ({ png, points }) => {
    const image = new Image();
    image.src = `data:image/png;base64,${png}`;
    await image.decode();

    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) throw new Error('Modal paint sampling requires a Canvas2D context');

    context.drawImage(image, 0, 0);
    return points.map(([x, y]) => Array.from(context.getImageData(x, y, 1, 1).data));
  }, { png, points });
}
