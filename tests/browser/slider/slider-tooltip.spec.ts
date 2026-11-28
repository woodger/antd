import type { Page } from '@playwright/test';
import { expect, test } from '../test';
import reference from '../fixtures/ant-design-slider-tooltip-reference.json' with { type: 'json' };

interface Position {
  x: number;
  y: number;
}

const visiblePanels = '.ant-slider-tooltip:popover-open';

test.use({ viewport: { width: 900, height: 620 } });

/** Selects a new Slider and resets the owner's visible state and callback log. */
async function selectCase(page: Page, name: string) {
  await page.goto('/?fixture=slider-tooltip');
  await page.getByLabel('Slider tooltip scenario').selectOption(name);
}

/** Changes a prop without stealing focus or dispatching a pointer event. */
function ownerAction(page: Page, name: string) {
  return page.getByRole('button', { name, exact: true }).evaluate((node: HTMLButtonElement) => {
    node.click();
  });
}

/** Repeats the action from the source trace and records synthetic event coordinates. */
async function act(page: Page, name: string) {
  const sliders = page.getByRole('slider');
  const first = sliders.first();

  if (name === 'hover' || name === 'tap') {
    const thumb = page.locator('#slider-tooltip-fixture .ant-slider-handle-1');
    const bounds = await thumb.boundingBox();
    if (!bounds) {
      throw new Error('The Slider thumb is missing');
    }
    const x = bounds.x + bounds.width / 2;
    const y = bounds.y + bounds.height / 2;
    if (name === 'tap') await page.touchscreen.tap(x, y);
    else await page.mouse.move(x, y);
  }
  else if (name === 'hover-popup') await page.locator(visiblePanels).first().hover();
  else if (name === 'away' || name === 'away-short') await page.mouse.move(10, 440);
  else if (name === 'focus-first' || name === 'focus-short') await first.focus();
  else if (name === 'focus-last') await sliders.last().focus();
  else if (name === 'blur-first' || name === 'blur-short') await first.blur();
  else if (name === 'blur-last') await sliders.last().blur();
  else if (name === 'outside') await page.getByRole('button', { name: 'Outside' }).click();
  else if (name === 'escape') await page.keyboard.press('Escape');
  else if (name === 'resize') {
    const viewport = page.viewportSize();
    if (!viewport) {
      throw new Error('The test requires a fixed viewport');
    }
    await page.setViewportSize({ ...viewport, width: viewport.width + 1 });
  }
  else if (name === 'dispatch-click' || name.startsWith('dispatch-menu')) {
    return first.evaluate((element, action) => {
      const menu = action.startsWith('dispatch-menu');
      const rect = element.getBoundingClientRect();
      const event = new MouseEvent(menu ? 'contextmenu' : 'click', {
        bubbles: true,
        cancelable: true,
        button: menu ? 2 : 0,
        clientX: rect.left + (action.endsWith('-alt') ? 8 : 2),
        clientY: rect.top + 2,
        detail: 1
      });

      return {
        prevented: !element.dispatchEvent(event),
        point: menu ? { x: event.clientX, y: event.clientY } : undefined
      };
    }, name);
  }
  else if (name !== 'initial' && name !== 'wait') await ownerAction(page, name);
}

/** Reads visible tooltips, the callback log, and positions relative to the last context menu. */
function readState(page: Page, point?: Position) {
  return page.evaluate(({ selector, point }) => {
    const panels = [...document.querySelectorAll(selector)];
    const eventsOutput = document.querySelector('[data-testid="slider-tooltip-events"]');
    const events: unknown = JSON.parse(eventsOutput?.textContent ?? '[]');
    const bounds = point ? panels[0]?.getBoundingClientRect() : undefined;

    return {
      panels: panels.map(node => node.textContent?.trim()).sort(),
      events,
      menuOffset: point && bounds
        ? [bounds.left + bounds.width / 2 - point.x, bounds.bottom - point.y] : undefined
    };
  }, { selector: visiblePanels, point });
}

for (const { profile, frames } of reference.cases) {
  test.describe(`Slider Tooltip ${profile.id}`, () => {
    test.use({ hasTouch: 'touch' in profile && profile.touch });

    test('matches the pinned visibility and event trace', async ({ page }) => {
      await selectCase(page, profile.id);
      const events: Array<readonly (string | boolean)[]> = [];
      let point: Position | undefined;

      for (const [index, step] of profile.steps.entries()) {
        await test.step(step, async () => {
          const action = await act(page, step);
          point = action?.point ?? point;
          const frame = frames[index];
          events.push(...frame.events);

          if ('prevented' in frame) expect(action?.prevented).toBe(frame.prevented);
          // Short frames are recorded before the configured delay. All other frames settle it.
          await page.waitForTimeout(step.endsWith('-short') ? 55 : 390);

          await expect(async () => {
            const { menuOffset, ...state } = await readState(page, point);
            expect(state).toEqual({ panels: frame.panels, events });
            if ('menuOffset' in frame && frame.menuOffset) {
              expect(menuOffset).toHaveLength(2);
              expect(Math.abs((menuOffset?.[0] ?? Infinity) - frame.menuOffset[0]))
                .toBeLessThanOrEqual(1.25);
              expect(Math.abs((menuOffset?.[1] ?? Infinity) - frame.menuOffset[1]))
                .toBeLessThanOrEqual(1);
            }
          }).toPass({ timeout: 4000 });
        });
      }
    });
  });
}

test('Slider reports completion without custom animation in reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await selectCase(page, 'single-custom');
  await ownerAction(page, 'open');

  await expect.poll(() => readState(page)).toMatchObject({
    panels: ['25'], events: [['after', true]]
  });

  await ownerAction(page, 'close');

  await expect.poll(() => readState(page)).toMatchObject({
    panels: [], events: [['after', true], ['after', false]]
  });
});
