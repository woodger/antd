import source from '../fixtures/ant-design-float-button-css-object-reference.json'
  with { type: 'json' };
import { expect, test } from '../test';
import { observeStyles } from './css-object-probe';

test.use({ viewport: source.reference.viewport });

test('FloatButton applies semantic CSS objects and updates BackTop progress in place', async ({
  page
}) => {
  await page.goto('/select-components-hydration.html?fixture=float-button-styles');
  await page.addScriptTag({ type: 'module', url: '/float-button-css-object.client.ts' });
  const trigger = page.locator('.probe-float-group .ant-float-btn-group-trigger');
  const child = page.locator('.probe-float-child');
  const scroll = page.locator('#probe-scroll');
  await trigger.click();
  await expect(child).toBeVisible();
  await scroll.evaluate(node => {
    node.scrollTop = (node.scrollHeight - node.clientHeight) / 2;
  });
  const readStyles = await observeStyles(page, source.settings.parts);

  for (const [phase, frame] of source.frames.entries()) {
    // A click outside this group would close the open list before reading the styles.
    if (phase > 0) {
      await page.locator('#probe-update').dispatchEvent('input');
    }
    await expect(page.locator('#probe-phase')).toHaveText(String(phase));

    const state = await page.evaluate(() => ({
      focused: document.querySelector('.probe-float-group .ant-float-btn-group-trigger')
        === document.activeElement,
      scrollTop: document.querySelector('#probe-scroll')?.scrollTop,
      open: Boolean(document.querySelector('.probe-float-child')),
      events: JSON.parse(document.querySelector('#probe-events')?.textContent ?? 'null')
    }));
    expect(state, 'FloatButton state at phase ' + phase).toEqual(frame.state);
    await expect.poll(readStyles, { message: 'FloatButton CSS at phase ' + phase })
      .toEqual(frame.slots);
  }

  await trigger.click();
  await expect(child).toHaveCount(0);
  await expect(trigger).toBeFocused();
  await expect(page.locator('#probe-events')).toHaveText(
    JSON.stringify(['open:true', 'trigger', 'open:false', 'trigger'])
  );
  await page.locator('.probe-float-back-top').click();
  await expect.poll(() => scroll.evaluate(node => node.scrollTop)).toBe(0);
});
