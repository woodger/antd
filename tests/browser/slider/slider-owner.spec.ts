import type { Locator, Page } from '@playwright/test';
import { expect, test } from '../test';
import source from '../../reference/ant-design-slider-owner-reference.json' with { type: 'json' };

type Profile = (typeof source.profiles)[number];
type EventLog = (string | number | number[])[][];
type Point = { x: number; y: number; };

test.use({ viewport: source.reference.viewport, locale: 'en-US', reducedMotion: 'reduce' });

/** Reads handle values, actual focus, and the callback order visible to the owner. */
function snapshot(root: Locator) {
  return root.evaluate(node => {
    const handles = [...node.querySelectorAll<HTMLInputElement>('input[type=range]')];
    const owner = node.querySelector('[data-owner]');
    const output = node.querySelector('[data-events]');

    return {
      wasFocused: handles.findIndex(handle => handle === document.activeElement),
      values: handles.map(handle => handle.valueAsNumber),
      events: JSON.parse(output?.textContent ?? '[]'),
      owner: JSON.parse(owner?.textContent ?? 'null')
    };
  });
}

/** Selects the same rail position as the independent capture before the owner can detach it. */
async function railPoint(root: Locator): Promise<Point> {
  const box = await root.locator('.ant-slider-rail').boundingBox();
  if (!box) throw new Error('Missing Slider rail geometry');

  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/** Drives each real input phase from the source capture. */
async function activate(page: Page, root: Locator, action: string, point?: Point) {
  switch (action) {
    case 'mark':
    case 'repeat':
      await root.getByRole('button', { name: 'Middle', exact: true }).click();
      break;
    case 'keydown':
      await root.getByRole('slider').first().focus();
      await page.keyboard.down('ArrowRight');
      break;
    case 'keyup':
      await page.keyboard.up('ArrowRight');
      break;
    case 'down':
      if (!point) throw new Error('Missing Slider pointer origin');
      await page.mouse.move(point.x, point.y);
      await page.mouse.down();
      break;
    case 'move':
      if (!point) throw new Error('Missing Slider pointer origin');
      await page.mouse.move(point.x + 40, point.y);
      break;
    case 'up':
      await page.mouse.up();
      break;
    default:
      throw new Error('Unknown Slider action: ' + action);
  }
}

/** Includes the binding notification and the documented native scalar gesture cancellation. */
function expectedEvents(scenario: Profile['scenario'], upstream: EventLog): EventLog {
  const output: EventLog = [];
  const canceledScalar = !scenario.range && scenario.action === 'key' && scenario.update === 'replace';
  for (const entry of upstream) {
    const [kind, version, value] = entry;
    if (canceledScalar && kind === 'complete') continue;

    output.push(entry);
    if (kind === 'change') {
      const notified = scenario.mutate && Array.isArray(value) ? [28, ...value.slice(1)] : value;
      output.push(['value', version, notified]);
    }
  }
  return output;
}

for (const [index, { scenario, frames }] of source.profiles.entries()) {
  const mode = scenario.range ? 'range' : 'single';
  const action = scenario.mutate ? 'mark with a mutated callback value' : scenario.action;
  test(`Slider ${mode} handles ${action} when its owner chooses to ${scenario.update}`, async ({ page }) => {
    await page.goto('/?fixture=slider-owner&profile=' + index);
    const root = page.locator('#slider-owner-fixture');
    const point = scenario.action === 'rail' ? await railPoint(root) : undefined;

    for (const frame of frames) {
      await test.step(frame.action, async () => {
        const { action, errors, events, ...state } = frame;
        const railUnmount = scenario.action === 'rail' && action !== 'mount';
        expect(errors).toEqual(railUnmount
          ? Array(2).fill("Cannot read properties of null (reading 'focus')")
          : []);

        if (action !== 'mount') await activate(page, root, action, point);

        await expect.poll(() => snapshot(root)).toEqual({
          ...state, events: expectedEvents(scenario, events)
        });
      });
    }
  });
}
