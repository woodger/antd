import type { Locator } from '@playwright/test';
import reference from '../../reference/ant-design-table-selection-owner-reference.json'
  with { type: 'json' };
import registry from '../../porting-registry';
import { expect, test } from '../test';

const { viewport, locale, timeZone: timezoneId } = reference.reference;
test.use({ viewport, locale, timezoneId });

/** Reads the checked inputs and callback trace from the published component fixture. */
function readSelection(fixture: Locator) {
  return fixture.evaluate(root => ({
    mounted: Boolean(root.querySelector('table')),
    checked: [...root.querySelectorAll('tbody input:checked')]
      .map(input => input.getAttribute('aria-label')?.slice('Choose '.length)),
    disabled: [...root.querySelectorAll('tbody input:disabled')]
      .map(input => input.getAttribute('aria-label')?.slice('Choose '.length)),
    events: JSON.parse(root.querySelector('[data-testid="selection-owner-events"]')?.textContent
      ?? '[]')
  }));
}

for (const { profile, frames } of reference.cases) {
  test(`Table completes selection with the original callbacks during ${profile.id}`, async ({
    page
  }) => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version,
      revision: registry.upstream.revision,
      archiveSha256: registry.upstream.archiveSha256,
      repeat: 2
    });
    await page.goto(`/?fixture=table-selection-owner&profile=${profile.id}`);
    const fixture = page.locator('#table-selection-owner-fixture');

    for (const { step, ...state } of frames) {
      const [key, action] = step.split(':');
      const role = profile.radio ? 'radio' : 'checkbox';
      const control = fixture.getByRole(role, { name: `Choose ${key}`, exact: true });

      if (action === 'Space') {
        await control.press('Space');
        await expect(control).toBeFocused();
      }
      else {
        await control.click(action === 'Shift' ? { modifiers: ['Shift'] } : {});
      }

      const expected = { ...state };
      if (profile.id === 'title-data' && step === 'd') {
        // The native payload contains the known records after the page changes.
        const sourceSelect = 'updated select d=D true a=New A,<missing>,<missing>,d=D click';
        expect(state.events).toContain(sourceSelect);
        expected.events = state.events.map(event => event === sourceSelect
          ? 'updated select d=D true a=New A,d=D click'
          : event);
      }

      await expect.poll(() => readSelection(fixture)).toEqual(expected);
      const count = state.events.filter(event => event.includes(' control change ')).length;
      await expect(fixture.getByTestId('selection-owner-change-types')).toHaveText(
        JSON.stringify(Array<string>(count).fill('change'))
      );
    }
  });
}

test('Table discards selection when the native click is canceled', async ({ page }) => {
  await page.goto('/?fixture=table-selection-owner&profile=checkbox-disable&cancel-first');
  const fixture = page.locator('#table-selection-owner-fixture');

  await fixture.getByRole('checkbox', { name: 'Choose a', exact: true }).click();

  await expect.poll(() => readSelection(fixture)).toEqual({
    mounted: true, checked: [], disabled: ['a'], events: ['initial click a true']
  });
  await expect(fixture.getByTestId('selection-owner-change-types')).toHaveText('[]');

  await fixture.getByRole('checkbox', { name: 'Choose b', exact: true }).click();

  await expect.poll(() => readSelection(fixture)).toEqual({
    mounted: true,
    checked: ['b'],
    disabled: ['a'],
    events: [
      'initial click a true',
      'updated click b true',
      'updated select b=B true b=B click',
      'updated selection change single b b=B',
      'updated control change b true'
    ]
  });
});

test('Table handles a native input change with no preceding click', async ({ page }) => {
  await page.goto('/?fixture=table-selection-owner&profile=checkbox-select');
  const fixture = page.locator('#table-selection-owner-fixture');

  await fixture.getByRole('checkbox', { name: 'Choose a', exact: true })
    .evaluate((input: HTMLInputElement) => {
      input.checked = true;
      const change = new Event('change', { bubbles: true });
      input.dispatchEvent(change);
    });

  await expect.poll(() => readSelection(fixture)).toEqual({
    mounted: true,
    checked: ['a'],
    disabled: [],
    events: [
      'initial select a=A true a=A change',
      'initial selection change single a a=A',
      'initial control change a true'
    ]
  });
  await expect(fixture.getByTestId('selection-owner-change-types')).toHaveText('["change"]');
});
