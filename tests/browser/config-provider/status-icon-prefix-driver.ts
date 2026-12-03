import type { Page } from '@playwright/test';

export const statusIconProfiles = [
  { id: 'canonical', componentPrefix: undefined },
  { id: 'custom', componentPrefix: 'suite' }
] as const;

export const alertStatuses = ['success', 'info', 'warning', 'error'] as const;
export const resultStatuses = ['success', 'error', 'info', 'warning'] as const;
export const progressStatuses = [
  { id: 'line-success', props: { percent: 100 } },
  { id: 'line-small', props: { percent: 50, size: 'small', status: 'exception' } },
  { id: 'line-steps', props: { percent: 50, steps: 5, status: 'exception' } },
  { id: 'circle', props: { percent: 100, type: 'circle' } },
  { id: 'dashboard', props: { percent: 50, type: 'dashboard', status: 'exception' } }
] as const;

export const statusIconTheme = {
  token: {
    motion: false, fontSize: 16,
    colorIcon: '#315780', colorIconHover: '#1766aa', colorTextDisabled: '#808080'
  },
  components: {
    Alert: { withDescriptionIconSize: 28 },
    Progress: { circleIconFontSize: '1.5em' },
    Result: { iconFontSize: 54 }
  }
};

const prefixes = ['anticon', 'glyph', 'moved', 'local'];

/** Reads the active styles on icon elements and their disabled pointer behavior. */
async function readIcons(page: Page) {
  return await page.locator('[data-status-icon-field], [role="tooltip"]:visible').evaluateAll((fields, namespaces) => {
    const selector = namespaces.map(prefix => `[class~="${prefix}"]`).join(',');
    return Object.fromEntries(fields.map(field => {
      const icons = Array.from(field.querySelectorAll(selector), icon => {
        const classes = [...icon.classList].filter(token => namespaces.some(prefix =>
          token === prefix || token.startsWith(`${prefix}-`))).sort().join(' ');
        const { fontSize, color, pointerEvents } = getComputedStyle(icon);
        return { classes, fontSize, color, pointerEvents };
      });
      const id = field.hasAttribute('data-status-icon-field') ? field.id : 'tooltip';
      return [id, icons];
    }));
  }, prefixes);
}

/** Reads hover color at the same point in each implementation's close icon. */
async function hoverCloseIcon(page: Page) {
  const glyph = page.locator('#alert-success button svg');
  await glyph.hover();
  return await glyph.evaluate(node => getComputedStyle(node).color);
}

/** Keeps the Alert focused and the small Progress tooltip open across a namespace update. */
export async function observeStatusIcons(page: Page) {
  const close = page.locator('#alert-success button');
  await close.waitFor();
  const initial = await readIcons(page);
  const closeHoverColor = await hoverCloseIcon(page);

  await close.focus();
  await page.locator('#progress-tiny svg').first().hover();
  const tooltip = page.getByRole('tooltip');
  const tooltipGlyph = tooltip.locator('svg');
  const originalClose = await close.elementHandle();
  const originalGlyph = await tooltipGlyph.elementHandle();
  try {
    const opened = (await readIcons(page)).tooltip;
    await page.locator('#rename-status-icons').evaluate(button => (button as HTMLButtonElement).click());
    await page.locator('#rename-status-icons[data-icon-prefix="moved"]').waitFor();
    const updated = await readIcons(page);
    const openTooltip = await tooltip.ariaSnapshot();
    const focus = await close.evaluate((button, previous) => ({
      sameButton: button === previous, focused: document.activeElement === button
    }), originalClose);
    const sameTooltipGlyph = await tooltipGlyph.evaluate((glyph, previous) =>
      glyph === previous, originalGlyph);

    return { initial, closeHoverColor, opened, updated, openTooltip, focus, sameTooltipGlyph };
  }
  finally {
    await originalClose.dispose();
    await originalGlyph.dispose();
  }
}
