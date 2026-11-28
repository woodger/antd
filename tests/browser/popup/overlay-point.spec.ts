import type { ElementHandle, Page } from '@playwright/test';
import { expect, test } from '../test';
import reference from '../fixtures/ant-design-overlay-point-reference.json' with { type: 'json' };

/** Drives the same action and viewport coordinates as the upstream observation. */
async function act(page: Page, step: string) {
  const trigger = page.locator('#reference-trigger');
  const box = await trigger.boundingBox();
  if (!box) {
    throw new Error('The positioning trigger is missing');
  }

  if (step === 'menu-a' || step === 'menu-b') {
    const [x, y] = step === 'menu-a' ? [25, 20] : [223, 48];
    await page.mouse.click(box.x + x, box.y + y, { button: 'right' });
  }
  else if (step === 'click') {
    await page.mouse.click(box.x + 84, box.y + 31);
  }
  else if (step === 'hover' || step === 'move') {
    const [x, y] = step === 'hover' ? [62, 18] : [12, 23];
    await page.mouse.move(box.x + x, box.y + y);
  }
  else if (step === 'leave') {
    await page.mouse.move(2, 2);
  }
  else if (step === 'focus' || step === 'keyboard-click') {
    await trigger.focus();
    if (step === 'keyboard-click') await page.keyboard.press('Enter');
  }
  else if (step === 'force') {
    await page.getByRole('button', { name: 'Force point alignment' }).evaluate(
      (button: HTMLButtonElement) => button.click()
    );
  }
  else if (step === 'scroll') {
    await page.locator('#reference-scroller').evaluate(node => { node.scrollTop = 13; });
  }
  else if (step === 'resize') {
    await page.setViewportSize({ width: 898, height: 620 });
  }
  else {
    throw new Error(`Unknown point scenario action ${step}`);
  }
}

/** Reports layout relative to the trigger so fixture placement can stay independent. */
async function snapshot(page: Page, previous: ElementHandle | null) {
  return page.evaluate(oldPanel => {
    const trigger = document.getElementById('reference-trigger');
    const output = document.querySelector('[data-testid="point-events"]');
    if (!trigger || !output) {
      throw new Error('The overlay point fixture is missing');
    }
    const triggerRect = trigger.getBoundingClientRect();
    const panel = document.querySelector('.reference-point-panel:popover-open');
    const rect = panel?.getBoundingClientRect();
    const placement = panel && [...panel.classList]
      .find(token => token.includes('-placement-'))?.split('-placement-')[1];
    const round = (value: number) => Math.round(value * 10) / 10;

    return {
      events: JSON.parse(output.textContent ?? ''),
      visible: Boolean(panel),
      position: rect ? [round(rect.left - triggerRect.left), round(rect.top - triggerRect.top)] : null,
      placement: placement ?? null,
      samePanel: panel ? panel === oldPanel : null
    };
  }, previous);
}

for (const sample of reference.observations) {
  test(`alignPoint follows the pinned trigger for ${sample.id}`, async ({ page }) => {
    await page.setViewportSize({ width: 900, height: 620 });
    await page.goto('/?fixture=overlay-point');
    await page.getByLabel('Point scenario').selectOption(sample.id);
    let panel: ElementHandle | null = null;

    for (const [index, step] of sample.steps.entries()) {
      await act(page, step);
      const source = sample.frames[index];

      // Keyboard activation has no pointer position. Shared surfaces retain live anchor tracking.
      const position = step === 'keyboard-click' || sample.shared && step === 'scroll'
        ? [0, 80] : source.position;
      await expect.poll(() => snapshot(page, panel)).toEqual({ ...source, position });
      if (source.visible) {
        panel = await page.locator('.reference-point-panel:popover-open').elementHandle();
      }
    }
  });
}

test('changing the point of an open Popover preserves the draft, editor and focus', async ({
  page
}) => {
  await page.setViewportSize({ width: 900, height: 620 });
  await page.goto('/?fixture=overlay-point');
  await page.getByLabel('Point scenario').selectOption('popover-repeat');
  await act(page, 'menu-a');
  const input = page.getByRole('textbox', { name: 'Popup draft' });
  await input.fill('Retained draft');
  const editor = await input.elementHandle();
  await input.evaluate((node: HTMLInputElement) => { node.setSelectionRange(2, 7); });

  await page.locator('#reference-trigger').evaluate(trigger => {
    const { left, top } = trigger.getBoundingClientRect();
    const event = new MouseEvent('contextmenu', {
      bubbles: true, cancelable: true, button: 2, clientX: left + 223, clientY: top + 48
    });
    trigger.dispatchEvent(event);
  });

  await expect.poll(async () => (await snapshot(page, null)).position).toEqual([223, 52]);
  await expect(input).toHaveValue('Retained draft');
  await expect(input).toBeFocused();
  expect(await input.evaluate((node: HTMLInputElement, old) => [
    node === old, node.selectionStart, node.selectionEnd
  ], editor)).toEqual([true, 2, 7]);
  await expect(page.getByTestId('point-events')).toHaveText('[true]');
});

test('point dismissal follows the current portal when its callback returns a new container', async ({
  page
}) => {
  await page.setViewportSize({ width: 900, height: 620 });
  await page.goto('/?fixture=overlay-point');
  await page.getByLabel('Point scenario').selectOption('popover-point');
  await page.getByRole('button', { name: 'Set point portal' }).evaluate(
    (button: HTMLButtonElement) => button.click()
  );
  await act(page, 'menu-a');
  const first = page.locator('#first-point-portal');
  const second = page.locator('#second-point-portal');
  const selector = '.reference-point-panel:popover-open';
  const panel = await first.locator(selector).elementHandle();

  await page.getByRole('button', { name: 'Move point portal' }).evaluate(
    (button: HTMLButtonElement) => button.click()
  );
  await expect(second.locator(selector)).toBeVisible();
  expect(await second.locator(selector).evaluate((node, old) => node === old, panel)).toBe(true);

  // Wait for the real non-bubbling event so the assertion observes a delivered scroll.
  await first.evaluate(node => new Promise<void>(resolve => {
    node.addEventListener('scroll', () => resolve(), { once: true });
    node.scrollTop = 13;
  }));

  await expect(second.locator(selector)).toBeVisible();

  await second.evaluate(node => { node.scrollTop = 13; });

  await expect(second.locator(selector)).toHaveCount(0);
  await expect(page.getByTestId('point-events')).toHaveText('[true,false]');
});
