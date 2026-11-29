import type { Locator } from '@playwright/test';
import reference from '../../reference/ant-design-cascader-alignment-reference.json' with { type: 'json' };
import { expect, test } from '../test';

type AlignmentSnapshot = typeof reference.cases[number]['states']['initial'];
type ObservedAlignment = Omit<AlignmentSnapshot, 'editorRetained' | 'popupRetained'>;

/** Waits for the known alignment geometry to appear with a steady search editor. */
async function compareAlignment(anchor: Locator, expected: AlignmentSnapshot) {
  const { editorRetained: _editorRetained, popupRetained: _popupRetained, ...layout } = expected;
  await expect.poll(() => anchor.evaluate(async root => {
    // Allow resize notifications and the frame applying their geometry to complete.
    for (let frame = 0; frame < 3; frame++) {
      await new Promise(requestAnimationFrame);
    }

    const popup = document.querySelector('.ant-select-dropdown');
    const editor = root.querySelector('input');
    if (!popup || !editor || !popup.getClientRects().length) {
      return null;
    }
    const start = editor.selectionStart;
    const end = editor.selectionEnd;
    if (start === null || end === null) {
      return null;
    }

    const rect = root.getBoundingClientRect();
    const bounds = popup.getBoundingClientRect();
    const placementClass = [...popup.classList]
      .find(name => name.startsWith('ant-select-dropdown-placement-'));
    const metric = (value: number) => Math.round(value * 1000) / 1000;
    const measurement: ObservedAlignment = {
      left: metric(bounds.left - rect.left),
      below: metric(bounds.top - rect.bottom),
      above: metric(bounds.bottom - rect.top),
      width: metric(bounds.width),
      height: metric(bounds.height),
      placement: placementClass ?? null,
      query: editor.value,
      selection: [start, end],
      focused: document.activeElement === editor
    };
    return measurement;
  })).toEqual(layout);
}

for (const { name, states } of reference.cases) {
  test(`Cascader popup alignment matches the pinned ${name} case`, async ({ page }) => {
    await page.setViewportSize({ width: 1100, height: 700 });
    await page.goto(`/?fixture=cascader-alignment&alignment=${name}`);
    const root = page.locator('#cascader-alignment-fixture');
    const anchor = root.locator('.alignment-anchor .ant-select');
    const editor = anchor.getByRole('combobox');
    const popup = page.locator('.ant-select-dropdown');
    await editor.fill('North');
    await editor.evaluate((input: HTMLInputElement) => input.setSelectionRange(1, 4));

    await expect(anchor).toHaveClass(/alignment-props-match/);
    await compareAlignment(anchor, states.initial);
    if (!states.replaced || !states.resized) {
      return;
    }

    const originalEditor = await editor.elementHandle();
    const originalPopup = await popup.elementHandle();
    const replace = root.getByRole('button', { name: 'Replace alignment', exact: true });
    await replace.dispatchEvent('click');
    await expect(root).toHaveAttribute('data-alignment-changed', 'true');

    await expect(anchor).toHaveClass(/alignment-props-match/);
    await compareAlignment(anchor, states.replaced);
    expect(await editor.evaluate((node, before) => node === before, originalEditor))
      .toBe(states.replaced.editorRetained);
    expect(await popup.evaluate((node, before) => node === before, originalPopup))
      .toBe(states.replaced.popupRetained);

    await page.setViewportSize({ width: 1120, height: 720 });

    await compareAlignment(anchor, states.resized);
    expect(await editor.evaluate((node, before) => node === before, originalEditor))
      .toBe(states.resized.editorRetained);
    expect(await popup.evaluate((node, before) => node === before, originalPopup))
      .toBe(states.resized.popupRetained);
  });
}
