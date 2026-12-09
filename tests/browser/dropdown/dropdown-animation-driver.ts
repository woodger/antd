// Observes the named CSS phases, completion callbacks, and a real draft across popup openings.
import type { Page } from '@playwright/test';
import type { DropdownProps } from '@woodger/antd';

type PopupMotionOptions = Pick<DropdownProps, 'prefixCls' | 'transitionName' | 'animation' | 'destroyOnHidden'>;

const profiles = {
  'dropdown-animation-only': { animation: 'probe' },
  'dropdown-priority': { animation: 'probe', transitionName: 'transition-probe' },
  'dropdown-local-prefix': { prefixCls: 'local-dropdown', animation: 'probe', transitionName: '' },
  'dropdown-provider-prefix': { animation: 'probe' },
  'dropdown-fallback': { animation: '', transitionName: 'transition-probe' },
  'dropdown-disabled': { animation: '', transitionName: '' },
  'dropdown-default': { animation: '' },
  'dropdown-live': { prefixCls: 'local-dropdown', animation: 'probe' },
  'dropdown-destroy': { animation: 'probe', destroyOnHidden: true },
  'dropdown-portal': { prefixCls: 'portal-dropdown', animation: 'probe' },
  'table-filter': { prefixCls: 'filter-dropdown', animation: 'probe', transitionName: 'transition-probe' },
  'tabs-more': { prefixCls: 'more-popup', animation: 'probe', transitionName: 'transition-probe' },
  'tabs-default-prefix': { animation: 'probe', transitionName: 'transition-probe' }
} as const satisfies Record<string, PopupMotionOptions>;

export type DropdownAnimationProfile = keyof typeof profiles;
export const dropdownAnimationProfiles = Object.keys(profiles) as DropdownAnimationProfile[];

const names = [
  'ant-dropdown-probe', 'local-dropdown-probe', 'suite-dropdown-probe', 'updated-dropdown-next',
  'portal-dropdown-probe', 'filter-dropdown-probe', 'transition-probe', 'more-popup-probe',
  'ant-tabs-dropdown-probe'
];
const phases = ['appear', 'enter', 'leave'];
const activeRules = names.flatMap(name => phases.map(phase => `
  .${name}-${phase}-active {
    animation: observe-${name}-${phase} 60s linear both paused;
  }
  @keyframes observe-${name}-${phase} {
    from {
      opacity: .92;
      transform: translateX(12px);
    }
    to {
      opacity: 1;
      transform: translateX(0px);
    }
  }
`));
export const dropdownAnimationCss = `
  .animation-popup {
    animation-play-state: paused !important;
  }
${activeRules.join('\n')}`;

/** Supplies the same motion options and live namespace change to each owner. */
export function getDropdownAnimationOptions(
  profile: DropdownAnimationProfile,
  updated = false
): PopupMotionOptions {
  if (profile === 'dropdown-live' && updated) {
    return { prefixCls: 'updated-dropdown', animation: 'next' };
  }

  return profiles[profile];
}

interface MotionFrame {
  animation: string;
  phase: string | undefined;
  duration: number;
}

  /** Captures active CSS, then lets the browser finish the animation at its last keyframe. */
export async function observeDropdownAnimation(page: Page, profile: DropdownAnimationProfile) {
  const panel = page.locator('.animation-popup');
  const editor = panel.locator('#animation-editor');
  const trace = page.locator('#animation-completions');
  const measurePosition = profile === 'dropdown-portal';
  let count = 0;

  /** Changes owner state while leaving DOM focus on its existing target. */
  async function update(operation: 'open' | 'close' | 'change') {
    await page.locator(`#animation-${operation}`).evaluate((button: HTMLButtonElement) => button.click());
  }

  /** Flushes committed DOM changes before testing a hidden or repeatedly opened panel. */
  async function frame() {
    await page.evaluate(() => new Promise<void>(resolve => {
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
    }));
  }

  /** Returns both the tracked CSS phase and any notifications that followed it. */
  async function settle(open: boolean) {
    count += 1;
    const handle = await page.waitForFunction(({ count, measure }) => {
      const log: boolean[] = JSON.parse(document.querySelector('#animation-completions')?.textContent ?? '[]');
      if (log.length >= count) {
        return { motion: null, before: log, animationName: undefined, position: undefined };
      }

      const popup = document.querySelector('.animation-popup');
      const animation = popup?.getAnimations().find(item => item instanceof CSSAnimation);
      if (!(animation instanceof CSSAnimation) || !popup) {
        return undefined;
      }

      const phase = [...popup.classList].find(token => /-(appear|enter|leave)-active$/.test(token));
      const isStock = phase?.startsWith('ant-slide-') && !animation.animationName.startsWith('observe-');
      const motion: MotionFrame = {
        animation: isStock ? 'stock slide' : animation.animationName,
        phase,
        duration: Number(animation.effect?.getTiming().duration ?? 0)
      };
      const trigger = measure ? document.getElementById('animation-trigger') : undefined;
      const position = trigger ? {
        activeOffset: Math.round(popup.getBoundingClientRect().left - trigger.getBoundingClientRect().left),
        transform: getComputedStyle(popup).transform
      } : undefined;
      return { motion, before: log, animationName: animation.animationName, position };
    }, { count, measure: open && measurePosition });
    const observed = await handle.jsonValue();
    await handle.dispose();
    if (!observed) {
      throw new Error('Missing the popup motion frame');
    }
    const { motion, before, animationName, position } = observed;

    if (motion) {
      await panel.evaluate((node, name) => {
        const animation = node.getAnimations().find(item =>
          item instanceof CSSAnimation && item.animationName === name);
        if (!animation) {
          throw new Error('Missing the active popup animation');
        }
        animation.finish();
      }, animationName);
    }
    await page.waitForFunction(expected => {
      const log: boolean[] = JSON.parse(document.querySelector('#animation-completions')?.textContent ?? '[]');
      return log.length >= expected;
    }, count);
    await frame();
    const after: boolean[] = JSON.parse(await trace.textContent() ?? '[]');

    const settledOffset = position ? await panel.evaluate(node => {
      const trigger = document.getElementById('animation-trigger');
      if (!trigger) {
        throw new Error('Missing the animation trigger');
      }
      return Math.round(node.getBoundingClientRect().left - trigger.getBoundingClientRect().left);
    }) : undefined;
    return { motion, before, after, position: position && { ...position, settledOffset } };
  }

  /** The editor remains available for DOM inspection even when the popup is closed. */
  function draft() {
    return editor.evaluateAll(nodes => (nodes[0] as HTMLInputElement | undefined)?.value ?? null);
  }

  await trace.waitFor({ state: 'attached' });
  await frame();
  const initial = await draft();
  await update('open');
  const opened = await settle(true);
  await editor.fill('Edited');
  const original = await editor.elementHandle();
  try {
    let changed;
    if (profile === 'dropdown-live') {
      await update('change');
      await frame();
      changed = {
        draft: await draft(),
        sameEditor: await editor.evaluate((node, before) => node === before, original),
        animations: await panel.evaluate(node => node.getAnimations().length)
      };
    }

    await update('close');
    const closed = await settle(false);
    const hidden = await draft();
    await update('open');
    const reopened = await settle(true);
    const finalDraft = await draft();
    const sameEditor = await editor.evaluate((node, before) => node === before, original);

    return { initial, opened, closed, hidden, reopened, finalDraft, sameEditor, changed };
  }
  finally {
    await original.dispose();
  }
}
