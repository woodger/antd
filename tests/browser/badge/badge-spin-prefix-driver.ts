// Compares the positioned Badge keyframe with the general icon spin at fixed animation times.
import type { Locator, Page } from '@playwright/test';

type BadgeSpinCase = {
  id: string;
  kind: 'number' | 'dot' | 'custom' | 'standalone';
  fixedPrefix?: string;
  scrollNumberPrefixCls?: string;
};

export const badgeSpinProfiles = [
  { id: 'canonical', root: 'ant', badge: 'ant-badge', direction: 'ltr' },
  { id: 'local-rtl', root: 'suite', badge: 'work-badge', direction: 'rtl' }
] as const;
export const badgeSpinCases: readonly BadgeSpinCase[] = [
  { id: 'numeric', kind: 'number' },
  { id: 'dot', kind: 'dot' },
  { id: 'custom', kind: 'custom' },
  { id: 'standalone', kind: 'standalone' },
  { id: 'local-number', kind: 'custom', scrollNumberPrefixCls: 'local-number' },
  { id: 'previous', kind: 'custom', fixedPrefix: 'glyph' },
  { id: 'default', kind: 'custom', fixedPrefix: 'anticon' }
];
export const badgeSpinTheme = { token: { motion: false } };

/** Updates the provider independently of the focus on its native anchor. */
export async function setBadgeSpinNamespace(page: Page, namespace: string) {
  await page.locator('#badge-spin-namespace').evaluate((input, value) => {
    if (!(input instanceof HTMLInputElement)) {
      throw new Error('Missing Badge namespace input');
    }

    input.value = value;
    const event = new Event('input', { bubbles: true });
    input.dispatchEvent(event);
  }, namespace);
  await page.locator(`[data-badge-spin-namespace="${namespace}"]`).waitFor();
}

/** Pauses each CSS spin to measure both its angle and its offset from the indicator's position. */
export function snapshotBadgeSpin(fixture: Locator) {
  return fixture.evaluate(root => Array.from(root.querySelectorAll('[data-badge-spin-case]'), owner => {
    const id = owner.getAttribute('data-badge-spin-case');
    const indicator = owner.querySelector('sup, [data-badge-spin-custom]');
    if (!indicator) {
      throw new Error(`Missing indicator in Badge spin case ${id}`);
    }

    const animation = indicator.getAnimations().find(item => item instanceof CSSAnimation
      && /(?:antBadgeLoadingCircle|loadingCircle)$/.test(item.animationName));
    const name = animation instanceof CSSAnimation ? animation.animationName : undefined;
    const kind = name?.endsWith('antBadgeLoadingCircle') ? 'badge' : name ? 'icon' : 'none';
    const { animationDuration, animationIterationCount, animationTimingFunction } = getComputedStyle(indicator);
    animation?.pause();

    const frames = [250, 750].map(time => {
      if (animation) {
        animation.currentTime = time;
      }
      const transform = getComputedStyle(indicator).transform;
      const matrix = new DOMMatrix(transform === 'none' ? undefined : transform);
      return {
        rotation: Math.round(Math.atan2(matrix.b, matrix.a) * 180 / Math.PI) + 0,
        translate: [Number(matrix.e.toFixed(2)) + 0, Number(matrix.f.toFixed(2)) + 0]
      };
    });
    return { id, kind, animationDuration, animationIterationCount, animationTimingFunction, frames };
  }));
}

/** Measures the live rename and checks the retained indicator and its anchor. */
export async function observeBadgeSpin(page: Page) {
  const fixture = page.locator('[data-badge-spin-namespace]');
  const button = page.getByRole('button', { name: 'Count anchor', exact: true });
  const indicator = page.locator('[data-badge-spin-case="numeric"] > sup');
  const before = await snapshotBadgeSpin(fixture);
  await button.focus();
  const original = await indicator.elementHandle();
  await setBadgeSpinNamespace(page, 'moved');

  const after = await snapshotBadgeSpin(fixture);
  const sameIndicator = await indicator.evaluate((element, original) => element === original, original);
  await original.dispose();
  const focused = await button.evaluate(element => element === document.activeElement);
  await page.keyboard.press('Enter');
  const activations = await page.locator('#badge-spin-activations').innerText();
  return { before, after, sameIndicator, focused, activations };
}
