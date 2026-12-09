import type { ElementHandle, Page } from '@playwright/test';
import observation from '../../reference/ant-design-tour-container-update-observation.json'
  with { type: 'json' };
import { expect, test } from '../test';

test.use({ viewport: observation.reference.viewport, reducedMotion: 'reduce' });

interface TourNodes {
  mask: ElementHandle;
  placeholder: ElementHandle;
  panel: ElementHandle;
  draft: ElementHandle;
}

/** Records each layer and the live value and focus of the panel field. */
async function frame(page: Page, nodes: TourNodes) {
  return page.evaluate(previous => {
    /** Compares the visible layer to the node captured before the owner update. */
    function layer(selector: string, original: Node) {
      const node = document.querySelector(selector);
      return { target: node?.closest('[data-tour-host]')?.id, same: node === original };
    }

    const field = document.querySelector<HTMLInputElement>('[aria-label="Tour draft"]');
    return {
      mask: layer('.ant-tour-mask', previous.mask),
      placeholder: layer('.ant-tour-target-placeholder', previous.placeholder),
      panel: layer('.ant-tour', previous.panel),
      draft: {
        same: field === previous.draft,
        value: field?.value,
        selection: [field?.selectionStart, field?.selectionEnd],
        focused: field === field?.ownerDocument.activeElement
      }
    };
  }, nodes);
}

for (const sample of observation.cases) {
  const name = `Tour resolves its three portal layers on owner updates for ${sample.id}`;
  test(name, async ({ page }) => {
    const query = new URLSearchParams({ fixture: 'tour-container-update', profile: sample.id });
    await page.goto('/?' + query);

    const mask = page.locator('.ant-tour-mask');
    const placeholder = page.locator('.ant-tour-target-placeholder');
    const panel = page.locator('.ant-tour').filter({ visible: true });
    const draft = panel.getByRole('textbox', { name: 'Tour draft' });
    await expect(panel.getByText('First step', { exact: true })).toBeVisible();
    await draft.fill('Edited tour');
    await draft.evaluate((node: HTMLInputElement) => node.setSelectionRange(1, 4));
    const nodes = {
      mask: await mask.elementHandle(),
      placeholder: await placeholder.elementHandle(),
      panel: await panel.elementHandle(),
      draft: await draft.elementHandle()
    };
    try {
      await expect.poll(() => frame(page, nodes)).toEqual(sample.initial);

      await page.evaluate(async markers => {
        for (const marker of markers) {
          document.getElementById('tour-host-one')?.removeAttribute(`data-tour-${marker}-host`);
          document.getElementById('tour-host-two')?.setAttribute(`data-tour-${marker}-host`, '');
        }
        for (let frame = 0; frame < 5; frame++) await new Promise(requestAnimationFrame);
      }, sample.markers);
      await expect.poll(() => frame(page, nodes)).toEqual(sample.beforeUpdate);

      const update = page.locator(`#tour-update-${sample.action}`);
      await update.evaluate((node: HTMLButtonElement) => node.click());
      const title = sample.action === 'step' ? 'Second step' : 'First step';
      await expect(panel.getByText(title, { exact: true })).toBeVisible();
      await expect.poll(() => frame(page, nodes)).toEqual(sample.updated);

      const close = page.locator('#tour-update-close');
      await close.evaluate((node: HTMLButtonElement) => node.click());
      const layers = page.locator('.ant-tour,.ant-tour-mask,.ant-tour-target-placeholder');
      await expect(layers).toHaveCount(sample.remaining);
    }
    finally {
      for (const node of Object.values(nodes)) await node.dispose();
    }
  });
}
