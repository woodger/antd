import type { Page } from '@playwright/test';
import type { ThemeConfig } from '@woodger/antd';

const durationOverrides = { motionDurationMid: '650ms', motionDurationSlow: '750ms' };
export const floatRelativeDuration = 'calc(150ms * (2em / 10px))';

export const floatMotionProfiles = {
  default: {},
  global: { theme: { token: { motionDurationMid: '0.4s', motionDurationSlow: '0.5s' } } },
  aliases: { theme: { components: { FloatButton: durationOverrides } } },
  'undefined-token': { theme: {
    token: { motion: undefined }, components: { FloatButton: durationOverrides }
  } },
  calculated: { theme: { components: { FloatButton: {
    motionDurationMid: 'calc(325ms + .145s)',
    motionDurationSlow: 'clamp(.3s, .76s, .91s)'
  } } } },
  'css-time': { theme: { components: { FloatButton: {
    motionDurationMid: '4.7e2MS', motionDurationSlow: '+7.6E-1S'
  } } } },
  relative: { listStyle: { fontSize: '20px', '--ant-motion-duration-slow': floatRelativeDuration } },
  algorithm: { theme: { components: {
    FloatButton: { algorithm: true, motionBase: 0.3, motionUnit: 0.2 }
  } } },
  disabled: {
    prefixCls: 'motion-test',
    theme: {
      cssVar: { prefix: 'float-motion' },
      token: { motion: false },
      components: { FloatButton: durationOverrides }
    },
    listStyle: { '--ant-motion-duration-slow': '850ms', '--float-motion-motion-duration-slow': '850ms' }
  }
} satisfies Record<string, {
  prefixCls?: string;
  theme?: ThemeConfig;
  listStyle?: Record<string, string>;
}>;

export type FloatMotionProfile = keyof typeof floatMotionProfiles;

const targets = {
  backTop: '.motion-back-top',
  circle: '.motion-circle-list',
  square: '.motion-square-list'
};

/** Observes the duration of the animations actually started by one visibility change. */
async function observeChange(page: Page, open: boolean) {
  return page.evaluate(async ({ open, targets }) => {
    const control = document.querySelector<HTMLButtonElement>('#motion-actions');
    if (!control) throw new Error('Missing the FloatButton visibility control');

    const durations = { backTop: 0, circle: 0, square: 0 };
    const found = new Set<string>();
    control.click();
    for (let frame = 0; frame < 8; frame += 1) {
      await new Promise(requestAnimationFrame);
      for (const name of ['backTop', 'circle', 'square'] as const) {
        const element = document.querySelector(targets[name]);
        if (!element) continue;
        found.add(name);

        for (const animation of element.getAnimations()) {
          const duration = animation.effect?.getTiming().duration;
          if (typeof duration === 'number' && Number.isFinite(duration)) {
            durations[name] = Math.max(durations[name], Math.round(duration * 1000) / 1000);
          }
        }
      }
    }

    if (open && found.size !== Object.keys(targets).length) {
      throw new Error(`Missing an open FloatButton target: ${[...found].join(', ')}`);
    }
    return durations;
  }, { open, targets });
}

/** Waits for both visibility changes so each subsequent cycle starts with settled controls. */
async function observeCycle(page: Page) {
  const enter = await observeChange(page, true);
  await page.waitForFunction(selectors => Object.values(selectors).every(selector => {
    const element = document.querySelector(selector);
    return element && !element.getAnimations().length;
  }), targets);

  const leave = await observeChange(page, false);
  await page.waitForFunction(selectors => Object.values(selectors).every(selector =>
    !document.querySelector(selector)
  ), targets);
  return { enter, leave };
}

/** Runs the normal cycle and repeats it after enabling motion in the same provider. */
export async function observeFloatMotionTheme(page: Page, profile: FloatMotionProfile) {
  await page.locator('#motion-actions').waitFor();
  const initial = await observeCycle(page);
  if (profile !== 'disabled') return { initial };

  await page.locator('#motion-enable').dispatchEvent('click');
  return { initial, enabled: await observeCycle(page) };
}
