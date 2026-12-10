import type { Page } from '@playwright/test';
import type { ThemeConfig } from '@woodger/antd';

export const feedbackMotionProfiles = [
  'default', 'namespaced', 'undefined-token', 'calculated', 'css-time'
] as const;
export type FeedbackMotionProfile = (typeof feedbackMotionProfiles)[number];

const timings = {
  default: { alert: '650ms', form: '450ms', message: '550ms', notification: '600ms', segmented: '600ms' },
  calculated: {
    alert: 'calc(350ms + .2s)', form: 'max(.25s, 475ms)', message: 'calc(250ms + .4s)',
    notification: 'min(.85s, 800ms)', segmented: 'clamp(.1s, .7s, .9s)'
  },
  'css-time': {
    alert: '+5.5e-1S', form: '4.75E2MS', message: '6.5e2\\6d s /* entrance and exit */',
    notification: '+8e-1S', segmented: '+7e-1S'
  }
};

/** Keeps positive component durations while switching the provider's motion setting. */
export function feedbackMotionTheme(profile: FeedbackMotionProfile, enabled: boolean): ThemeConfig {
  const motion = enabled && profile === 'undefined-token' ? undefined : enabled;
  const duration = profile === 'calculated' || profile === 'css-time'
    ? timings[profile] : timings.default;

  return {
    token: { motion },
    cssVar: profile === 'namespaced' || profile === 'calculated' || profile === 'css-time'
      ? { prefix: 'feedback-motion' } : undefined,
    components: {
      Alert: { motionDurationSlow: duration.alert },
      Form: { motionDurationFast: duration.form },
      Message: { motionDurationMid: duration.message },
      Notification: { motionDurationMid: duration.notification },
      Segmented: { motionDurationSlow: duration.segmented }
    }
  };
}

const form = '#feedback-motion_help';
const message = '.feedback-motion-message';
const notification = '.feedback-motion-notification';
const radios = '.feedback-motion-segmented input[type="radio"]';
const startTargets = {
  alert: '.feedback-motion-alert',
  form,
  message: `[class*="-notice"]:has(${message})`,
  notification: `[class*="-notice"]:has(${notification})`,
  segmented: '.feedback-motion-segmented [class*="-segmented-thumb"]'
};
const endTargets = { form, message: startTargets.message, notification: startTargets.notification };

/** Watches finite animations owned by the specified surfaces from the moment the action runs. */
async function observeMotion<Target extends string>(
  page: Page, start: boolean, targets: Record<Target, string>
) {
  const motions = await page.evaluate(async ({ start, targets, radios }) => {
    const control = document.querySelector<HTMLButtonElement>(
      start ? '#feedback-motion-start' : '#feedback-motion-clear'
    );
    if (!control) throw new Error('Missing feedback motion action');

    if (start) {
      const close = document.querySelector<HTMLElement>(
        '.feedback-motion-alert [aria-label="Dismiss feedback alert"]'
      );
      const next = [...document.querySelectorAll<HTMLInputElement>(radios)]
        .find(input => !input.checked);
      if (!close || !next) throw new Error('Missing initial Alert or Segmented choice');
      close.click();
      next.click();
    }
    control.click();

    const result = Object.fromEntries(Object.keys(targets).map(name => [name, 0]));
    for (let frame = 0; frame < 9; frame += 1) {
      await new Promise(requestAnimationFrame);
      for (const [name, selector] of Object.entries(targets)) {
        for (const node of document.querySelectorAll(selector)) {
          for (const animation of node.getAnimations({ subtree: true })) {
            const duration = animation.effect?.getTiming().duration;
            if (typeof duration === 'number' && Number.isFinite(duration)) {
              result[name] = Math.max(result[name], Math.round(duration * 1000) / 1000);
            }
          }
        }
      }
    }
    return result;
  }, { start, targets: targets as Record<string, string>, radios });
  return motions as Record<Target, number>;
}

/** Verifies removal and callback delivery before resetting the theme for the next cycle. */
async function observeCycle(page: Page) {
  const start = await observeMotion(page, true, startTargets);
  await page.waitForFunction(({ alert, form, message, notification, thumb }) =>
    !document.querySelector(alert) && Boolean(document.querySelector(form))
    && Boolean(document.querySelector(message)) && Boolean(document.querySelector(notification))
    && !document.querySelector(thumb),
  { alert: startTargets.alert, form, message, notification, thumb: startTargets.segmented });
  await page.waitForFunction(selectors => selectors.every(selector =>
    [...document.querySelectorAll(selector)].every(node => !node.getAnimations({ subtree: true }).length)
  ), Object.values(endTargets));

  const selected = await page.locator(radios).evaluateAll(nodes => nodes.findIndex(node =>
    node instanceof HTMLInputElement && node.checked
  ));
  const end = await observeMotion(page, false, endTargets);
  await page.waitForFunction(selectors => selectors.every(selector => !document.querySelector(selector)),
  [form, message, notification]);

  return {
    start,
    end,
    selected,
    alertEvents: JSON.parse(await page.locator('#feedback-motion-alert-log').textContent() || '[]'),
    formEvents: JSON.parse(await page.locator('#feedback-motion-form-log').textContent() || '[]')
  };
}

/** Runs the entry and exit sequence with motion disabled, enabled, and disabled again. */
export async function observeFeedbackMotionSetting(page: Page) {
  const initial = await observeCycle(page);
  await page.locator('#feedback-motion-toggle').dispatchEvent('click');
  const enabled = await observeCycle(page);
  await page.locator('#feedback-motion-toggle').dispatchEvent('click');
  const disabledAgain = await observeCycle(page);
  return { initial, enabled, disabledAgain };
}
