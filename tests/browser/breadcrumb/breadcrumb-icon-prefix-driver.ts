// Measures class-dependent icon styles without relying on the two trigger implementations.
import type { Locator, Page } from '@playwright/test';

export const breadcrumbIconProfiles = [
  { id: 'canonical', root: 'ant', trail: 'ant-breadcrumb', direction: 'ltr' },
  { id: 'local-rtl', root: 'suite', trail: 'work-trail', direction: 'rtl' }
] as const;
export const breadcrumbIconTheme = {
  token: { motion: false }, components: { Breadcrumb: { iconFontSize: 18 } }
};

type Profile = typeof breadcrumbIconProfiles[number];

/** Updates the provider without focusing the editor that drives the fixture. */
export async function setBreadcrumbIconNamespace(page: Page, namespace: string) {
  await page.locator('#breadcrumb-icon-namespace').evaluate((input, value) => {
    if (!(input instanceof HTMLInputElement)) {
      throw new Error('Missing Breadcrumb namespace input');
    }

    input.value = value;
    const event = new Event('input', { bubbles: true });
    input.dispatchEvent(event);
  }, namespace);
  await page.locator(`[data-breadcrumb-icon-namespace="${namespace}"]`).waitFor();
}

/** Reads the stock arrow and the styles that depend on the authored icon namespace. */
export async function measureBreadcrumbIcons(trail: Locator, namespace: string) {
  return trail.evaluate((nav, namespace) => {
    const svg = nav.querySelector('svg[data-icon="down"], .breadcrumb-arrow svg');
    const owner = svg?.parentElement;
    if (!svg || !owner) {
      throw new Error('Missing Breadcrumb dropdown arrow');
    }

    const arrow = getComputedStyle(owner);
    const { width, height } = getComputedStyle(svg);
    const authored = ['link', 'menu', 'legacy', 'bare'].map(id => {
      const label = nav.querySelector(`[data-breadcrumb-icon-label="${id}"]`);
      const icon = label?.previousElementSibling;
      if (!label || !icon) {
        throw new Error(`Missing authored Breadcrumb icon for ${id}`);
      }

      return {
        id, fontSize: getComputedStyle(icon).fontSize,
        gap: getComputedStyle(label).marginInlineStart
      };
    });

    return {
      direction: getComputedStyle(nav).direction,
      arrow: {
        classes: [...owner.classList].filter(value => value === namespace
          || value.startsWith(`${namespace}-`)),
        name: svg.getAttribute('data-icon'), viewBox: svg.getAttribute('viewBox'),
        path: svg.querySelector('path')?.getAttribute('d'),
        width, height, fontSize: arrow.fontSize, gap: arrow.marginInlineStart
      },
      authored
    };
  }, namespace);
}

/** Observes the focused and visible command during a live namespace change. */
export async function observeBreadcrumbIcons(page: Page, profile: Profile) {
  const trail = page.locator('#breadcrumb-icon-trail');
  const trigger = trail.locator(`.${profile.trail}-overlay-link`);
  const guide = trail.getByRole('link', { name: 'Guide' });
  const command = page.getByRole('menuitem', { name: 'Recent files' });
  const before = await measureBreadcrumbIcons(trail, 'glyph');

  await trigger.click();
  await command.focus();
  const original = await command.elementHandle();
  await setBreadcrumbIconNamespace(page, 'moved');

  const after = await measureBreadcrumbIcons(trail, 'moved');
  const menu = await command.evaluate((element, original) => ({
    sameCommand: element === original, focused: element === document.activeElement
  }), original);
  await original.dispose();
  const visible = await command.isVisible();
  const href = await guide.getAttribute('href');

  await command.click();
  await command.waitFor({ state: 'hidden' });
  const events = await page.locator('#breadcrumb-icon-events').innerText();
  return { before, after, menu: { ...menu, visible, href, events } };
}
