import type { ElementHandle, Locator } from '@playwright/test';
import reference from '../fixtures/ant-design-segmented-content-reference.json'
  with { type: 'json' };
import { setStylePhase } from '../style/css-object-probe';
import { expect, test } from '../test';

test.use({ viewport: reference.reference.viewport, locale: 'en-US' });

/** Reads label structure, radio state, authored styles and original DOM identity. */
function readFrame(form: Locator, rows: ElementHandle[], controls: ElementHandle[]) {
  return form.evaluate((node, originals) => {
    if (!(node instanceof HTMLFormElement)) {
      throw new Error('Missing Segmented form');
    }
    const body = [...node.querySelectorAll('.ant-segmented-item')].map((row, index) => {
      const control = row.querySelector('input');
      const caption = row.querySelector('.ant-segmented-item-label');
      if (!control || !caption) {
        throw new Error('Missing Segmented radio or its label');
      }
      const icon = caption.querySelector<HTMLElement>(':scope > .ant-segmented-item-icon');
      const sibling = icon?.nextElementSibling;
      return {
        value: control.value,
        checked: control.checked,
        disabled: control.disabled,
        text: caption.textContent,
        title: caption.getAttribute('title'),
        authoredLabel: caption.querySelector('[data-probe-label]')?.textContent ?? null,
        labelSpan: sibling?.localName === 'span' ? sibling.textContent : null,
        icon: icon ? {
          text: icon.textContent,
          authored: icon.querySelector('[data-probe-icon]')?.textContent ?? null,
          css: [icon.style.color, icon.style.outlineOffset],
          className: icon.classList.contains('probe-icon')
        } : null,
        focused: control === document.activeElement,
        same: row === originals.rows[index] && control === originals.controls[index]
      };
    });

    return {
      body,
      selection: new FormData(node).get('probe-choice'),
      events: JSON.parse(document.getElementById('probe-events')?.textContent ?? 'null')
    };
  }, { rows, controls });
}

for (const { profile, frames } of reference.cases) {
  test('Segmented preserves structured option content in ' + profile, async ({ page }) => {
    await page.goto('/select-components-hydration.html?profile=' + profile);
    await page.addScriptTag({ type: 'module', url: '/segmented-content.client.ts' });
    const form = page.locator('#probe-form');
    const options = form.locator('.ant-segmented-item');
    const radios = form.getByRole('radio');
    await expect(radios).toHaveCount(frames[0].body.length);
    const rows = await options.elementHandles();
    const controls = await radios.elementHandles();

    await expect.poll(() => readFrame(form, rows, controls)).toEqual(frames[0]);
    await setStylePhase(page, 1);
    await expect.poll(() => readFrame(form, rows, controls)).toEqual(frames[1]);
    for (const name of ['Icon choice', 'Empty glyph', 'Empty choice']) {
      const radio = form.getByRole('radio', { name, exact: true });
      await expect(radio).toHaveAccessibleName(name);
      await expect(radio.locator('..')).toBeVisible();
    }

    await form.locator('[data-probe-label]').click();

    await expect.poll(() => readFrame(form, rows, controls)).toEqual(frames[2]);
    const key = profile === 'vertical-rtl' ? 'ArrowDown' : 'ArrowRight';

    await page.keyboard.press(key);

    await expect.poll(() => readFrame(form, rows, controls)).toEqual(frames[3]);
  });
}
