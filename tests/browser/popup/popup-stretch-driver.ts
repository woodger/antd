// Measures the public popup sizing contract in CSS units and painted viewport coordinates.
import type { Page } from '@playwright/test';

export const popupStretchProfiles = [
  'tooltip', 'tooltip-late', 'tooltip-layers', 'tooltip-relative', 'tooltip-scaled',
  'tooltip-rotated', 'tooltip-point', 'tooltip-shared', 'tooltip-motion', 'popover',
  'popconfirm', 'typography', 'avatar', 'slider', 'slider-range', 'dropdown', 'tabs',
  'form', 'segmented', 'rate', 'float', 'menu', 'table'
] as const;
export type PopupStretchProfile = typeof popupStretchProfiles[number];
export const popupStretchViewport = { width: 1040, height: 710 };
export const popupStretchMotionCss = `
  .probe-stretch-motion-enter-active,
  .probe-stretch-motion-appear-active,
  .probe-stretch-motion-leave-active {
    animation: probe-stretch-animation 60s both paused;
  }
  @keyframes probe-stretch-animation {
    from { opacity: 0.8; }
    to { opacity: 1; }
  }
`;

/** Chooses the normal public owner and the coordinate plane for the sample. */
export function getPopupStretchProfile(profile: PopupStretchProfile) {
  const family = profile.split('-')[0];
  const kind = profile === family ? '' : profile.slice(family.length + 1);
  return {
    family, kind,
    shared: kind === 'shared',
    late: kind === 'late',
    point: kind === 'point',
    motion: kind === 'motion',
    range: kind === 'range',
    transform: kind === 'scaled' ? 'scale(0.8, 1.4)'
      : kind === 'rotated' ? 'rotate(8deg) scale(0.98, 1.1)' : undefined,
    zoom: kind === 'scaled' ? 1.25 : undefined
  };
}

const stepsByProfile: Partial<Record<PopupStretchProfile, readonly string[]>> = {
  tooltip: ['open', 'small', 'width-min', 'height-min', 'wide', 'minimum', 'close', 'small', 'exact',
    'open', 'remove'],
  'tooltip-late': ['open', 'exact', 'small', 'close', 'remove', 'wide', 'minimum', 'open'],
  'tooltip-layers': ['open', 'override', 'clear-styles', 'default-styles', 'content-box',
    'small', 'minimum', 'remove'],
  'tooltip-relative': ['open', 'percent', 'clear-styles', 'default-styles', 'remove'],
  'tooltip-scaled': ['open', 'small', 'minimum', 'percent', 'default-styles', 'rescale', 'exact'],
  'tooltip-rotated': ['open', 'small', 'minimum', 'close'],
  'tooltip-point': ['open', 'small', 'minimum', 'close'],
  'tooltip-shared': ['open', 'small', 'minimum', 'close', 'exact', 'open'],
  'tooltip-motion': ['open', 'small', 'finish-enter', 'close', 'wide', 'finish-leave', 'open'],
  popconfirm: ['open', 'small', 'roomy', 'minimum', 'wide', 'close'],
  'slider-range': ['open', 'minimum', 'close', 'remove']
};

// These owners can attach Tooltip to native controls whose dimensions differ from React.
export const delegatedStretchAnchors: Partial<Record<PopupStretchProfile, string>> = {
  form: '.ant-form-item-tooltip',
  segmented: '.ant-segmented-item',
  rate: '.ant-rate-star',
  float: '.ant-float-btn',
  menu: '.ant-menu-item',
  table: '.ant-table-column-sorter'
};

export interface StretchBox {
  visible: boolean;
  dimensions: string[];
  used: number[];
  size: number[];
  point?: number[];
}

export interface PopupStretchFrame {
  step: string;
  anchor: number[][];
  boxes: StretchBox[];
}

/** Exercises live props without dismissing the popup except when a close is requested. */
export async function observePopupStretch(page: Page, profile: PopupStretchProfile) {
  const sample = getPopupStretchProfile(profile);
  const panels = page.locator('.probe-stretch-popup');
  const first = panels.first();
  const frames: PopupStretchFrame[] = [];
  const currentViewport = page.viewportSize();

  /** Waits for resize delivery, style reconciliation, and the measured projection to converge. */
  async function settle() {
    await page.evaluate(async () => {
      for (let frame = 0; frame < 12; frame++) {
        await new Promise(requestAnimationFrame);
      }
    });
  }

  /** Records inline ownership and the painted box independently. */
  async function record(step: string) {
    await settle();
    const snapshot = await page.evaluate(({ family, point, delegatedAnchor }) => {
      const stage = document.getElementById('probe-stretch-stage');
      const selector = delegatedAnchor ?? (family === 'avatar' ? '.ant-avatar:last-child'
        : family === 'slider' ? '.ant-slider-handle'
          : family === 'tabs' ? '.ant-tabs-nav-more' : '#probe-stretch-trigger');
      const targets = Array.from(stage?.querySelectorAll(selector) ?? []);
      const anchor = (family === 'avatar' ? targets.slice(-1) : targets).map(node => {
        const bounds = node.getBoundingClientRect();
        return [bounds.width, bounds.height];
      });

      const boxes = Array.from(document.querySelectorAll<HTMLElement>('.probe-stretch-popup')).map(node => {
        const { width, height, minWidth, minHeight } = node.style;
        const visible = node.checkVisibility();
        const bounds = node.getBoundingClientRect();
        const css = getComputedStyle(node);
        return {
          visible,
          dimensions: [width, height, minWidth, minHeight],
          used: visible ? [parseFloat(css.width), parseFloat(css.height)] : [],
          size: visible ? [bounds.width, bounds.height] : [],
          ...(point && visible ? { point: [bounds.x, bounds.y] } : {})
        };
      });
      return { anchor, boxes };
    }, { ...sample, delegatedAnchor: delegatedStretchAnchors[profile] });
    frames.push({ step, ...snapshot });
  }

  /** Runs one setup action or one real action belonging to this profile. */
  async function action(step: string) {
    if (step === 'open' && sample.point) {
      await page.locator('#probe-stretch-trigger').click({
        button: 'right', position: { x: 27, y: 16 }
      });
    }
    else if (step.startsWith('finish-')) {
      await first.dispatchEvent('animationend', { animationName: 'probe-stretch-animation' });
    }
    else {
      await page.locator('#probe-stretch-' + step).dispatchEvent('click');
    }
    if ((step === 'rescale' || step === 'content-box') && currentViewport) {
      await page.setViewportSize({ ...currentViewport, width: currentViewport.width + 20 });
    }
    if (step === 'open') {
      await first.waitFor();
      if (sample.motion) {
        await page.locator('.probe-stretch-motion-enter-active, .probe-stretch-motion-appear-active')
          .waitFor();
      }
    }
    if (step === 'close' && sample.motion) {
      await page.locator('.probe-stretch-motion-leave-active').waitFor();
    }
    if (step === 'finish-leave' || step === 'close' && !sample.motion) {
      await first.waitFor({ state: 'hidden' });
    }
  }

  await page.locator('#probe-stretch-stage').waitFor({ state: 'attached' });
  if (!sample.shared && !sample.range) await first.waitFor({ state: 'attached' });
  await record('initial');
  if (sample.family === 'typography') await page.locator('#probe-stretch-trigger').hover();

  const steps = delegatedStretchAnchors[profile] ? ['open', 'small', 'close', 'wide', 'open']
    : stepsByProfile[profile] ?? ['open', 'small', 'minimum', 'wide', 'close'];
  for (const step of steps) {
    await action(step);
    await record(step);
  }
  return frames;
}
