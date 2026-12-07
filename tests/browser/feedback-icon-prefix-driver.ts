// Measures built-in status and close glyphs while App's notices stay mounted in their portals.
import type { Locator, Page } from '@playwright/test';

export const feedbackTypes = ['info', 'success', 'warning', 'error'] as const;
export const messageIconTypes = [...feedbackTypes, 'loading'] as const;
export const feedbackIconProfiles = [
  { id: 'canonical', root: 'ant', message: 'ant-message', notification: 'ant-notification',
    direction: 'ltr' },
  { id: 'local-rtl', root: 'suite', message: 'work-message', notification: 'work-notification',
    direction: 'rtl' }
] as const;
export const feedbackIconTheme = { token: { motion: false } };

type Profile = typeof feedbackIconProfiles[number];

/** Reads the drawing and the wrapper that owns its classes and rotation. */
function readGlyph(glyph: Locator, namespace: string) {
  return glyph.evaluate((svg, namespace) => {
    const wrapper = svg.parentElement;
    if (!wrapper) {
      throw new Error('Missing feedback icon wrapper');
    }

    const { width, height, color, fill, fillRule, animationName: svgAnimation } = getComputedStyle(svg);
    const { animationName, animationDuration } = getComputedStyle(wrapper);
    const namespaceClasses = [...wrapper.classList].filter(name => name === namespace
      || name.startsWith(`${namespace}-`));
    // The browser's default button font can produce fractional close glyph sizes.
    const widthPx = Math.round(Number.parseFloat(width) * 100) / 100;
    const heightPx = Math.round(Number.parseFloat(height) * 100) / 100;
    return { namespaceClasses, name: svg.getAttribute('data-icon'), viewBox: svg.getAttribute('viewBox'),
      path: svg.querySelector('path')?.getAttribute('d'), widthPx, heightPx, color, fill, fillRule,
      animationName, animationDuration, svgAnimation };
  }, namespace);
}

/** Updates context without moving focus out of an open notification. */
async function renameIcons(page: Page) {
  await page.locator('#feedback-icon-namespace').evaluate((input: HTMLInputElement) => {
    input.value = 'moved';
    const inputEvent = new Event('input', { bubbles: true });
    input.dispatchEvent(inputEvent);
  });
  await page.locator('[data-feedback-icons="moved"]').waitFor({ state: 'attached' });
}

/** Captures the open notices, context updates, keyed replacement, and one close callback. */
export async function observeFeedbackIcons(page: Page, profile: Profile) {
  const message = page.locator('#feedback-message-portal');
  const notification = page.locator('#feedback-notification-portal');
  const loading = message.locator('.feedback-message-loading');
  const error = notification.locator('.feedback-notification-error');
  const close = error.locator(`[class~="${profile.notification}-notice-close"]`);
  const closeGlyph = close.locator('svg');
  const messageIcon = `[class~="${profile.message}-notice-icon"]`;
  const notificationIcon = `[class~="${profile.notification}-notice-icon"]`;

  await page.getByRole('button', { name: 'Open feedback', exact: true }).click();

  /** Reads the default and supplied SVGs in the existing semantic icon slots. */
  async function frame(namespace: string) {
    const messages = [];
    const notifications = [];
    for (const type of messageIconTypes) {
      const status = message.locator(`.feedback-message-${type} ${messageIcon} svg`);
      messages.push({ type, glyph: await readGlyph(status, namespace) });
    }
    for (const type of feedbackTypes) {
      const status = notification.locator(`.feedback-notification-${type} ${notificationIcon} svg`);
      notifications.push({ type, glyph: await readGlyph(status, namespace) });
    }
    const dismissal = await readGlyph(closeGlyph, namespace);
    const closeClass = await closeGlyph.evaluate((svg, prefix) =>
      Boolean(svg.parentElement?.classList.contains(`${prefix}-notice-close-icon`)), profile.notification);
    const authored = await message.locator('.feedback-message-authored .authored-icon-slot svg')
      .evaluate(svg => ({ name: svg.getAttribute('data-icon'), width: getComputedStyle(svg).width,
        color: getComputedStyle(svg).color, parent: svg.parentElement?.classList.contains('authored-icon-slot') }));
    return { messages, notifications, dismissal, closeClass, authored };
  }

  const initial = await frame('glyph');
  const originalLoading = await loading.evaluateHandle(node => ({ node, glyph: node.querySelector('svg') }));
  await close.focus();
  const originalClose = await close.evaluateHandle(node => ({ button: node, glyph: node.querySelector('svg') }));

  await renameIcons(page);
  const moved = await frame('moved');
  const retained = {
    loading: await loading.evaluate((node, old) => node === old.node && node.querySelector('svg') === old.glyph,
      originalLoading),
    close: await close.evaluate((node, old) => ({ button: node === old.button,
      glyph: node.querySelector('svg') === old.glyph, focus: document.activeElement === node }), originalClose)
  };
  await originalClose.dispose();

  await page.locator('#feedback-default-icons').dispatchEvent('click');
  await page.locator('[data-feedback-icons="anticon"]').waitFor({ state: 'attached' });
  const reset = await frame('anticon');

  await page.locator('#feedback-replace-loading').dispatchEvent('click');
  await loading.getByText('Loading finished', { exact: true }).waitFor();
  const replacement = { sameNotice: await loading.evaluate((node, old) => node === old.node, originalLoading),
    glyph: await readGlyph(loading.locator('svg'), 'anticon') };
  await originalLoading.dispose();

  await close.click();
  await error.waitFor({ state: 'hidden' });
  await page.waitForFunction(() =>
    document.querySelector('#feedback-close-events')?.textContent === 'notification:error');
  const callbacks = await page.locator('#feedback-close-events').textContent();

  return { initial, moved, retained, reset, replacement, callbacks };
}
