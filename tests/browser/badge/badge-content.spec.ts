import type { ElementHandle, Page } from '@playwright/test';
import reference from '../fixtures/ant-design-badge-content-reference.json'
  with { type: 'json' };
import { setStylePhase } from '../style/css-object-probe';
import { expect, test } from '../test';

test.use({ viewport: reference.reference.viewport, locale: 'en-US' });

/** Reads direct custom content, the status branch, and the owner and badge identity. */
function readFrame(page: Page, badges: ElementHandle[], owners: ElementHandle[]) {
  return page.evaluate(({ badges, owners }) =>
    [...document.querySelectorAll('[data-probe-badge]')].map((badge, index) => {
      const body = badge.querySelector<HTMLElement>(':scope > .ant-scroll-number[data-show="true"]');
      const label = badge.querySelector(':scope > .ant-badge-status-text');
      const owner = badge.querySelector(':scope > [data-probe-owner]');
      const dot = badge.querySelector(':scope > .ant-badge-status-dot');
      const description = badge.querySelector(':scope > [data-ant-badge-description]');
      const content = [...badge.childNodes].filter(node => node.nodeType !== 8
        && ![owner, body, label, dot, description].some(part => part === node));

      return {
        count: body ? {
          tag: body.localName,
          text: body.textContent,
          title: body.getAttribute('title'),
          authored: body.querySelector('[data-probe-count]')?.textContent ?? null,
          dot: body.classList.contains('ant-badge-dot'),
          multiple: body.classList.contains('ant-badge-multiple-words'),
          style: body.style.outlineOffset,
          authoredClass: body.classList.contains('probe-badge-indicator')
        } : null,
        content: content.map(node => node.textContent).join(''),
        authored: badge.querySelector(':scope > [data-probe-count]')?.textContent ?? null,
        status: label ? {
          text: label.textContent,
          authored: label.querySelector('[data-probe-status]')?.textContent ?? null,
          dot: Boolean(dot)
        } : null,
        focused: Boolean(owner && owner === document.activeElement),
        same: badge === badges[index] && (!owner || owner === owners[index])
      };
    }), { badges, owners });
}

for (const { profile, frames } of reference.cases) {
  test('Badge renders structured ' + profile + ' count and status content', async ({ page }) => {
    await page.goto('/select-components-hydration.html?profile=' + profile);
    await page.addScriptTag({ type: 'module', url: '/badge-content.client.ts' });
    const badges = page.locator('[data-probe-badge]');
    const owners = page.locator('[data-probe-owner]');
    await expect(badges).toHaveCount(reference.settings.cases.length);
    if (profile === 'wrapped') {
      await page.locator('[data-probe-owner="rich"]').focus();
    }
    const originalBadges = await badges.elementHandles();
    const originalOwners = await owners.elementHandles();

    for (const [phase, frame] of frames.entries()) {
      await setStylePhase(page, phase);
      await expect.poll(() => readFrame(page, originalBadges, originalOwners)).toEqual(frame);
    }
    if (profile === 'wrapped') {
      const owner = page.locator('[data-probe-owner="rich"]');
      await expect(owner).toBeFocused();
      await expect(owner).not.toHaveAttribute('data-numeric-count');
      await expect(owner).not.toHaveAttribute('aria-describedby');
    }
  });
}
