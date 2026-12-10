import type { Page } from '@playwright/test';
import type { ThemeConfig } from '@woodger/antd';

export const drawerMotionThemeProfiles = ['default', 'namespaced', 'undefined-token'] as const;
export type DrawerMotionThemeProfile = (typeof drawerMotionThemeProfiles)[number];

/** Applies a positive local duration with either value of the provider's motion token. */
export function drawerMotionTheme(profile: DrawerMotionThemeProfile, enabled: boolean): ThemeConfig {
  const motion = enabled && profile === 'undefined-token' ? undefined : enabled;

  return {
    token: { motion },
    cssVar: profile === 'namespaced' ? { prefix: 'drawer-motion' } : undefined,
    components: { Drawer: { motionDurationSlow: '650ms' } }
  };
}

/** Samples the panel and mask from the visibility action through the first paint frames. */
async function observeTransition(page: Page, open: boolean, expected: boolean[]) {
  const animations = await page.evaluate(async open => {
    const control = document.getElementById(open ? 'drawer-motion-show' : 'drawer-motion-hide');
    if (!control) throw new Error('Missing the Drawer visibility control');
    control.click();

    const observed = { panel: false, mask: false };
    for (let frame = 0; frame < 8; frame += 1) {
      await new Promise(requestAnimationFrame);
      for (const part of ['panel', 'mask'] as const) {
        const element = document.querySelector(`.drawer-motion-${part}`);
        if (element?.getAnimations().some(animation => {
          const duration = animation.effect?.getTiming().duration;
          return typeof duration === 'number' && duration > 0;
        })) observed[part] = true;
      }
    }
    return observed;
  }, open);
  await page.waitForFunction(value =>
    document.getElementById('drawer-motion-callbacks')?.textContent === value, JSON.stringify(expected)
  );
  const content = page.locator('#drawer-motion-content');
  await content.waitFor({ state: open ? 'visible' : 'detached' });
  return animations;
}

/** Reuses one Drawer through disabled, enabled, and disabled visibility cycles. */
export async function observeDrawerMotionTheme(page: Page) {
  const events: boolean[] = [];

  /** Completes a cycle before starting a new theme phase. */
  async function cycle() {
    events.push(true);
    const enter = await observeTransition(page, true, events);
    events.push(false);
    const leave = await observeTransition(page, false, events);
    return { enter, leave };
  }

  await page.locator('#drawer-motion-show').waitFor();
  const initial = await cycle();
  await page.locator('#drawer-motion-toggle').dispatchEvent('click');
  const enabled = await cycle();
  await page.locator('#drawer-motion-toggle').dispatchEvent('click');
  const disabledAgain = await cycle();
  return { initial, enabled, disabledAgain, events };
}
