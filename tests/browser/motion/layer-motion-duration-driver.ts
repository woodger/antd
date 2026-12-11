import type { Page } from '@playwright/test';
import type { ThemeConfig } from '@woodger/antd';

export const layerDurationProfiles = ['global', 'component', 'undefined-token', 'css-time'] as const;
export type LayerDurationProfile = (typeof layerDurationProfiles)[number];

/** Supplies a scoped variable to Modal and a separate time expression to Tooltip. */
export function layerDurationTheme(profile: LayerDurationProfile): ThemeConfig {
  const modal = profile === 'component' ? {
    motionDurationSlow: 'calc(var(--layer-motion-time) + .27s)',
    motionDurationMid: 'clamp(.1s, .52s, .65s)'
  } : undefined;
  const literal = profile === 'css-time';

  return {
    cssVar: { prefix: 'layer-duration' },
    token: {
      ...(profile === 'undefined-token' ? { motion: undefined } : {}),
      motionDurationSlow: literal ? '+6.1e-1S' : 'calc(var(--layer-motion-time) + 210ms)',
      motionDurationMid: literal ? '+4.5e2MS' : 'max(.43s, 450ms)'
    },
    components: {
      Modal: modal,
      Tooltip: { motionDurationSlow: literal ? '6.3e2mS /* background */' : 'min(.72s, 630ms)' }
    }
  };
}

const modalTargets = { panel: '.duration-modal-root .ant-modal', mask: '.duration-modal-mask' };
const tooltipTargets = { background: '.ant-tooltip-unique-container-visible' };

/** Samples finite effects on the active surfaces, expressed in milliseconds. */
function sampleDurations<Target extends string>(
  page: Page, targets: Record<Target, string>, toggle?: string
): Promise<Record<Target, number>> {
  return page.evaluate(async ({ targets, toggle }) => {
    if (toggle) {
      const button = document.getElementById(toggle);
      if (!button) throw new Error('Missing the modal control');
      button.click();
    }

    const result = Object.fromEntries(Object.keys(targets).map(key => [key, 0]));
    for (let frame = 0; frame < 10; frame += 1) {
      await new Promise(requestAnimationFrame);
      for (const [part, selector] of Object.entries(targets)) {
        const surface = document.querySelector(selector);
        for (const animation of surface?.getAnimations() ?? []) {
          const duration = animation.effect?.getTiming().duration;
          if (typeof duration === 'number' && Number.isFinite(duration)) {
            result[part] = Math.max(result[part], Math.round(duration * 1000) / 1000);
          }
        }
      }
    }

    return result as Record<Target, number>;
  }, { targets: targets as Record<string, string>, toggle });
}

/** Measures Modal after open and close requests and Tooltip after an owner switch. */
export async function observeLayerDurations(page: Page) {
  const modal = page.locator('#layer-duration-modal-content');
  await page.locator('#layer-duration-open').waitFor();
  const enter = await sampleDurations(page, modalTargets, 'layer-duration-open');
  await page.waitForFunction(() =>
    document.getElementById('layer-duration-events')?.textContent === '[true]');
  await modal.waitFor({ state: 'visible' });

  const leave = await sampleDurations(page, modalTargets, 'layer-duration-close');
  await page.waitForFunction(() =>
    document.getElementById('layer-duration-events')?.textContent === '[true,false]');
  await modal.waitFor({ state: 'detached' });

  await page.locator('#layer-duration-first').hover();
  await page.locator(tooltipTargets.background).waitFor({ state: 'visible' });
  await page.locator('#layer-duration-second').hover();
  const { background } = await sampleDurations(page, tooltipTargets);
  await page.locator('.layer-duration-tooltip').filter({ hasText: 'Second tooltip' })
    .waitFor({ state: 'visible' });

  return { modal: { enter, leave }, tooltip: background };
}
