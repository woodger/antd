import source from '../fixtures/ant-design-calendar-css-object-reference.json'
  with { type: 'json' };
import { expect, test } from '../test';
import { observeStyles, setStylePhase } from './css-object-probe';

test.use({ viewport: source.reference.viewport });

test('Calendar preserves selections and custom render boundaries during CSS object updates', async ({
  page
}) => {
  await page.goto('/select-components-hydration.html?fixture=calendar-styles');
  await page.addScriptTag({ type: 'module', url: '/calendar-css-object.client.ts' });
  await page.locator(`#probe-month [title="${source.settings.pickedDate}"]`).click();
  await page.locator(`#probe-year [title="${source.settings.pickedMonth}"]`).click();
  await page.locator('#probe-custom-select').click();
  const draft = page.getByRole('textbox', { name: 'Outside draft' });
  await draft.fill('Edited draft');
  await draft.evaluate((node: HTMLInputElement) => node.setSelectionRange(1, 5));
  const readStyles = await observeStyles(page, source.settings.parts);

  for (const [phase, frame] of source.frames.entries()) {
    await setStylePhase(page, phase);

    const state = await draft.evaluate((node: HTMLInputElement) => {
      const calendars = Object.fromEntries(['month', 'year', 'custom'].map(name => {
        const surface = document.querySelector('#probe-' + name);
        const selected = surface?.querySelector('.probe-item.ant-picker-cell-selected');
        return [name, {
          title: selected?.getAttribute('title'),
          week: surface?.querySelectorAll('.ant-picker-cell-week').length,
          items: surface?.querySelectorAll('.probe-item').length,
          contents: surface?.querySelectorAll('.probe-item-content').length
        }];
      }));
      return {
        calendars,
        draft: {
          value: node.value,
          focused: node === document.activeElement,
          selection: [node.selectionStart, node.selectionEnd]
        },
        events: JSON.parse(document.querySelector('#probe-events')?.textContent ?? 'null')
      };
    });

    expect(state, 'Calendar state at phase ' + phase).toEqual(frame.state);
    expect(await readStyles(), 'Calendar CSS at phase ' + phase).toEqual(frame.slots);
  }
});
