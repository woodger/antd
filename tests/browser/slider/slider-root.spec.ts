import type { ElementHandle, Locator, Page } from '@playwright/test';
import { expect, test } from '../test';
import source from '../../reference/ant-design-slider-root-reference.json' with { type: 'json' };

type EventLog = (string | number | number[])[][];
type Point = { x: number; y: number; };

test.use({ viewport: source.reference.viewport, locale: 'en-US', reducedMotion: 'reduce' });

/** Checks the same mounted element and the focus and values exposed by the native inputs. */
function read(root: Locator, originalRoot: ElementHandle) {
  return root.evaluate((node, original) => {
    const handles = [...node.querySelectorAll<HTMLInputElement>('input[type=range]')];
    const owner = node.querySelector('[data-owner]');
    const events = node.querySelector('[data-events]');

    return {
      sameRoot: node.querySelector('.ant-slider') === original,
      wasFocused: handles.findIndex(handle => handle === document.activeElement),
      values: handles.map(handle => handle.valueAsNumber),
      owner: JSON.parse(owner?.textContent ?? 'null'),
      events: JSON.parse(events?.textContent ?? '[]')
    };
  }, originalRoot);
}

/** Drives a drag with two moves, keeping the pointer origin fixed through owner updates. */
async function drag(page: Page, origin: Point, action: string) {
  switch (action) {
    case 'down':
      await page.mouse.move(origin.x, origin.y);
      await page.mouse.down();
      break;
    case 'move':
      await page.mouse.move(origin.x + 40, origin.y);
      break;
    case 'move again':
      await page.mouse.move(origin.x + 76, origin.y);
      break;
    case 'up':
      await page.mouse.up();
      break;
    default:
      throw new Error('Unknown Slider drag action: ' + action);
  }
}

/** Adds only the native binding notification to the source event trace. */
function withBindingNotification(events: EventLog): EventLog {
  return events.flatMap(entry => entry[0] === 'change'
    ? [entry, ['value', ...entry.slice(1)]]
    : [entry]);
}

for (const [index, { scenario, frames }] of source.profiles.entries()) {
  const mode = scenario.range ? 'range' : 'single';
  test(`Slider ${mode} retains its mounted root during ${scenario.action} owner updates`, async ({ page }) => {
    await page.goto('/?fixture=slider-root&profile=' + index);
    const root = page.locator('#slider-root-fixture');
    const originalRoot = await root.locator('.ant-slider').elementHandle();
    const nativeRef = root.getByLabel('Slider native ref', { exact: true });
    let origin: Point | undefined;

    if (scenario.action !== 'ref') {
      const selector = scenario.action === 'handle' ? '.ant-slider-handle' : '.ant-slider-rail';
      const box = await root.locator(selector).first().boundingBox();
      if (!box) throw new Error('Missing Slider pointer geometry');

      origin = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    }

    for (const { action, errors, events, ...state } of frames) {
      await test.step(action, async () => {
        expect(errors).toEqual([]);
        if (action !== 'mount') {
          if (origin) await drag(page, origin, action);
          else await root.getByRole('button', { name: action, exact: true }).dispatchEvent('click');
        }

        await expect.poll(() => read(root, originalRoot)).toEqual({
          ...state, events: withBindingNotification(events)
        });
        await expect(nativeRef).toHaveText('connected');
      });
    }
  });
}
