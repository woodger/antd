import type { Page } from '@playwright/test';
import { expect, test } from '../test';
import source from '../../reference/ant-design-color-picker-owner-reference.json' with { type: 'json' };

type Point = { x: number; y: number; };
type Scenario = (typeof source.profiles)[number]['scenario'];
test.use({ viewport: source.reference.viewport, locale: 'en-US', reducedMotion: 'reduce' });

/** Reads the committed color and the events observed by the owner during native input. */
function snapshot(page: Page) {
  return page.evaluate(() => ({
    rendered: document.getElementById('color-owner-rendered')?.textContent ?? null,
    events: JSON.parse(document.getElementById('color-owner-events')?.textContent ?? '[]'),
    owner: JSON.parse(document.getElementById('color-owner-state')?.textContent ?? 'null')
  }));
}

/** Saves the pointer origin before an action can replace or unmount the popup. */
async function getOrigin(page: Page, scenario: Scenario) {
  if (scenario.action !== 'palette' && scenario.action !== 'gradient') return undefined;

  const target = scenario.action === 'palette' ? page.locator('.ant-color-picker-select')
    : page.locator('.ant-color-picker-gradient-slider .ant-slider-handle').nth(1);
  const box = await target.boundingBox();
  if (!box) throw new Error('Missing ColorPicker drag target');

  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/** Replays a captured pointer or editing action against the public component. */
async function activate(page: Page, action: string, origin?: Point) {
  switch (action) {
    case 'preset':
    case 'second preset':
      await page.locator('.ant-color-picker-presets-color').nth(action === 'preset' ? 0 : 1).click();
      break;
    case 'clear':
    case 'clear again':
      await page.locator('.ant-color-picker-operation')
        .getByRole('button', { name: 'Clear color', exact: true }).click();
      break;
    case 'single':
    case 'gradient':
      await page.getByText(action === 'single' ? 'Single' : 'Gradient', { exact: true }).click();
      break;
    case 'hex':
      await page.getByRole('textbox', { name: 'Hex color', exact: true }).fill('336699');
      break;
    case 'delete':
      await page.locator('.ant-color-picker-gradient-slider').getByRole('slider').nth(1).press('Delete');
      break;
    case 'keydown':
      await page.locator('.ant-color-picker-slider-group').getByRole('slider').first().focus();
      await page.keyboard.down('ArrowRight');
      break;
    case 'keyup':
      await page.keyboard.up('ArrowRight');
      break;
    case 'down':
      if (!origin) throw new Error('Missing ColorPicker pointer origin');
      await page.mouse.move(origin.x, origin.y);
      await page.mouse.down();
      break;
    case 'move':
      if (!origin) throw new Error('Missing ColorPicker pointer origin');
      await page.mouse.move(origin.x + 20, origin.y);
      break;
    case 'up':
      await page.mouse.up();
      break;
    default:
      throw new Error('Unknown ColorPicker action: ' + action);
  }
}

for (const { scenario, frames } of source.profiles) {
  test('ColorPicker retains the originating request during ' + scenario.id, async ({ page }) => {
    await page.goto('/?fixture=color-picker-owner&profile=' + scenario.id);
    const origin = await getOrigin(page, scenario);
    const interruptedDrag = ['palette-unmounts', 'gradient-drag-unmounts'].includes(scenario.id);

    for (const { action, errors, events, ...state } of frames) {
      await test.step(action, async () => {
        const lateRelease = interruptedDrag && action === 'up';
        const sourceFailure = scenario.id === 'delete-unmounts' && action === 'delete'
          ? Array(2).fill("Cannot read properties of null (reading 'hideHelp')")
          : interruptedDrag && (action === 'move' || lateRelease)
            ? ["Cannot read properties of null (reading 'getBoundingClientRect')"]
            : [];
        expect(errors).toEqual(sourceFailure);
        if (lateRelease) expect(events.at(-1)?.[0]).toBe('complete');
        if (action !== 'mount') await activate(page, action, origin);

        // Disposed native pointer captures never send the late upstream completion.
        await expect.poll(() => snapshot(page)).toEqual({
          ...state, events: lateRelease ? events.slice(0, -1) : events
        });
      });
    }
  });
}

test('ColorPicker completes a native palette key action when its change unmounts the picker', async ({ page }) => {
  await page.goto('/?fixture=color-picker-owner&profile=palette-unmounts');
  const handle = page.getByRole('button', { name: 'Saturation and brightness', exact: true });

  await handle.press('ArrowDown');

  await expect(handle).toHaveCount(0);
  await expect(page.locator('#color-owner-events')).toHaveText(JSON.stringify([
    ['change', 0, 'rgb(252,0,0)', false, 'rgb(252,0,0)'],
    ['complete', 0, 'rgb(252,0,0)', false, true]
  ]));
});
