import type { Locator, Page } from '@playwright/test';
import reference from '../../reference/ant-design-tabs-wheel-reference.json' with { type: 'json' };
import registry from '../../porting-registry';
import { expect, test } from '../test';

const { viewport, locale, timeZone: timezoneId } = reference.reference;
test.use({ viewport, locale, timezoneId });

interface WheelStep {
  x: number;
  y: number;
  pointer?: boolean;
  deltaMode?: number;
  ctrlKey?: boolean;
}

/** Reads physical displacement independent of the document's current scroll. */
function read(fixture: Locator, vertical: boolean, rtl: boolean) {
  return fixture.evaluate((root, { vertical, rtl }) => {
    const wrap = root.querySelector('.ant-tabs-nav-wrap');
    const list = root.querySelector('.ant-tabs-nav-list');
    if (!wrap || !list) throw new Error('Missing Tabs navigation');

    const view = wrap.getBoundingClientRect();
    const content = list.getBoundingClientRect();
    const edge = vertical ? content.bottom - view.bottom
      : rtl ? view.left - content.left : content.right - view.right;
    return {
      offset: Math.round(vertical ? content.top - view.top : content.left - view.left),
      atEnd: Math.abs(edge) <= 1,
      pageScroll: window.scrollY,
      events: JSON.parse(root.querySelector('[data-testid="wheel-directions"]')?.textContent
        ?? '[]') as string[],
      prevented: JSON.parse(root.querySelector('[data-testid="wheel-prevented"]')?.textContent
        || 'null') as boolean | null,
      focused: document.activeElement?.matches('[role="tab"]'),
      active: root.querySelector('[role="tab"][aria-selected="true"]')
        ?.getAttribute('data-tabs-key') ?? undefined
    };
  }, { vertical, rtl });
}

/** Uses the physical mouse at the viewport and precise DOM deltas for diagonal input. */
async function wheel(page: Page, wrap: Locator, step: WheelStep) {
  if (step.pointer) {
    const box = await wrap.boundingBox();
    if (!box) throw new Error('Missing Tabs wheel target');

    await page.mouse.move(box.x + box.width / 2, box.y + 15);
    await page.mouse.wheel(step.x, step.y);
  }
  else {
    await wrap.evaluate((target, { x, y, deltaMode, ctrlKey }) => {
      const event = new WheelEvent('wheel', {
        bubbles: true, cancelable: true, deltaX: x, deltaY: y, deltaMode, ctrlKey
      });
      target.dispatchEvent(event);
    }, step);
  }
}

/** Uses the measured final edge because the React and native layout sizes can differ. */
function compareFrame(
  { offset, atEnd, ...state }: Awaited<ReturnType<typeof read>>, end: boolean
) {
  const position = end ? { atEnd, direction: Math.sign(offset) } : { offset };
  return { ...state, ...position };
}

/** Mounts a fresh profile and keeps room for document scrolling in both directions. */
async function open(page: Page, profile: string) {
  await page.goto(`/?fixture=tabs-wheel&profile=${profile}`);
  const fixture = page.locator('#tabs-wheel-fixture');
  await fixture.getByRole('tab', { name: 'Tab 1', exact: true }).focus();
  await page.evaluate(() => window.scrollTo(0, 80));
  return fixture;
}

for (const { profile, frames } of reference.cases) {
  test(`Tabs wheel scrolling follows React for ${profile.id}`, async ({ page }) => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version,
      revision: registry.upstream.revision,
      archiveSha256: registry.upstream.archiveSha256,
      repeat: 2
    });
    const fixture = await open(page, profile.id);
    const wrap = fixture.locator('.ant-tabs-nav-wrap');
    const vertical = profile.placement === 'start' || profile.placement === 'end';
    const rtl = profile.dir === 'rtl';
    const initial = await read(fixture, vertical, rtl);

    for (const { step, ...expected } of frames) {
      await wheel(page, wrap, step);

      await expect.poll(async () => {
        const actual = await read(fixture, vertical, rtl);
        return compareFrame({
          ...actual,
          offset: actual.offset - initial.offset,
          pageScroll: actual.pageScroll - initial.pageScroll
        }, step.end === true);
      }, { message: step.id }).toEqual(compareFrame(expected, step.end === true));
    }
  });
}

test('Tabs routes wheel ties along the new orientation after a placement change', async ({ page }) => {
  const fixture = await open(page, 'top-overflow');
  const wrap = fixture.locator('.ant-tabs-nav-wrap');

  await wheel(page, wrap, { x: 28, y: -12 });
  await expect(fixture.getByTestId('wheel-directions')).toHaveText('["right"]');
  await page.getByTestId('rotate-tabs').dispatchEvent('click');
  await expect(fixture.getByRole('tablist')).toHaveAttribute('aria-orientation', 'vertical');
  const initial = await read(fixture, true, false);

  await wheel(page, wrap, { x: 20, y: -20 });

  await expect.poll(async () => {
    const current = await read(fixture, true, false);
    return {
      delta: current.offset - initial.offset,
      event: current.events.at(-1),
      active: current.active,
      focused: current.focused
    };
  }).toEqual({ delta: -20, event: 'bottom', active: '1', focused: true });
});

test('Tabs leaves zoom gestures and canceled wheel events to the browser', async ({ page }) => {
  const fixture = await open(page, 'top-overflow');
  const wrap = fixture.locator('.ant-tabs-nav-wrap');
  const initial = await read(fixture, false, false);

  await wheel(page, wrap, { x: 0, y: 24, ctrlKey: true });

  await expect.poll(() => read(fixture, false, false)).toEqual({ ...initial, prevented: false });

  await page.getByTestId('cancel-wheel').dispatchEvent('click');
  await wheel(page, wrap, { x: 30, y: 0 });

  await expect.poll(() => read(fixture, false, false)).toEqual({ ...initial, prevented: true });
});
