import type { Page } from '@playwright/test';
import { expect, test } from './test';
import source from '../reference/ant-design-checkable-owner-reference.json' with { type: 'json' };

type EventLog = unknown[][];
type Control = 'checkbox' | 'radio';

test.use({ viewport: source.reference.viewport, locale: 'en-US', reducedMotion: 'reduce' });

/** Reads native checked state and the callbacks reported by the owner. */
async function snapshot(page: Page) {
  return page.evaluate(() => {
    const root = document.getElementById('checkable-owner-fixture');
    const inputs = Array.from(root?.querySelectorAll('input') ?? [], input => ({
      label: input.labels?.[0]?.textContent?.trim(), checked: input.checked, disabled: input.disabled
    }));

    return {
      owner: JSON.parse(document.getElementById('owner-state')?.textContent ?? 'null'),
      events: JSON.parse(document.getElementById('owner-events')?.textContent ?? '[]') as EventLog,
      inputs
    };
  });
}

/** Replays pointer and keyboard actions against native controls. */
async function interact(page: Page, control: Control, action: string) {
  const [name, key] = action.split('>');
  const input = page.getByRole(control, { name, exact: true });
  if (key) await input.press(key);
  else await input.click();
}

/** Normalizes the documented DOM change event adapter. */
function sourceEvents(events: EventLog) {
  return events.map(entry => entry[0] === 'item' ? [...entry.slice(0, 4), 'change', entry[5]] : entry);
}

for (const { scenario, frames } of source.profiles) {
  test('Grouped checkable control honors the originating action during ' + scenario.id, async ({ page }) => {
    const control = scenario.control === 'checkbox' ? 'checkbox' : 'radio';
    await page.goto('/?fixture=checkable-owner&profile=' + scenario.id);

    for (const { action, events, errors, ...state } of frames) {
      await test.step(action, async () => {
        expect(errors).toEqual([]);
        if (action !== 'mount') await interact(page, control, action);

        await expect.poll(async () => {
          const { events, ...current } = await snapshot(page);
          const callbacks = events.filter(([kind]) => kind === 'item' || kind === 'group');
          return { ...current, events: callbacks };
        }).toEqual({ ...state, events: sourceEvents(events) });
      });
    }
  });
}

for (const control of ['checkbox', 'radio'] as const) {
  const target = control === 'checkbox' ? [0, false] : false;
  const groupEvent = control === 'checkbox'
    ? ['group', 0, target]
    : ['group', 0, false, true, true];
  const itemEvent = ['item', 0, false, true, 'change', 'INPUT'];

  test(control + ' group retains the value callback through reconfiguration in onChange', async ({ page }) => {
    await page.goto('/?fixture=checkable-owner&profile=' + control + '-group-replaces-owner');
    await interact(page, control, 'Beta');

    await expect.poll(async () => (await snapshot(page)).events).toEqual([
      itemEvent, ['binding', 0, target], groupEvent, ['value', 0, target]
    ]);
  });

  test(control + ' group finishes onChange after removal from the value binding', async ({ page }) => {
    await page.goto('/?fixture=checkable-owner&profile=' + control + '-group-unmounts&phase=binding');
    await interact(page, control, 'Beta');

    await expect.poll(async () => (await snapshot(page)).inputs).toEqual([]);
    await expect.poll(async () => (await snapshot(page)).events).toEqual([
      itemEvent, ['binding', 0, target], groupEvent
    ]);
  });
}

test('Checkbox finishes the same action when onCheckedChange removes the child', async ({ page }) => {
  await page.goto('/?fixture=checkable-owner&profile=checkbox-removes-child&phase=checked');
  await interact(page, 'checkbox', 'Beta');

  await expect.poll(async () => (await snapshot(page)).events).toEqual([
    ['checked', 0, true], ['item', 0, false, true, 'change', 'INPUT'],
    ['binding', 1, [0, false]], ['group', 0, [0, false]], ['value', 0, [0, false]]
  ]);
});

for (const { control, profile, action } of [
  { control: 'checkbox', profile: 'checkbox-removes-child', action: 'Beta' },
  { control: 'radio', profile: 'radio-removes-child', action: 'Beta' },
  { control: 'radio', profile: 'radio-button-arrow', action: 'Alpha>ArrowRight' }
] as const) {
  test(profile + ' keeps the authored input focusable after a props update', async ({ page }) => {
    await page.goto('/?fixture=checkable-owner&profile=' + profile);
    const first = page.getByRole(control, { name: 'Alpha', exact: true });
    const original = await first.elementHandle();

    await interact(page, control, action);
    await page.getByRole('button', { name: 'Focus Alpha', exact: true }).dispatchEvent('click');

    await expect(first).toBeFocused();
    expect(await first.evaluate((node, before) => node === before, original)).toBe(true);
  });
}

for (const control of ['checkbox', 'radio'] as const) {
  test(control + ' group keeps typed option keys distinct after reordering', async ({ page }) => {
    const observed = source.observations.find(({ scenario }) => scenario.control === control);
    if (!observed) throw new Error('Missing typed option key observation');
    expect(observed.frames[1].inputs.map(({ label }) => label))
      .toEqual(['Alpha', 'Gamma', 'Alpha', 'Delta']);
    await page.goto('/?fixture=checkable-owner&profile=' + observed.scenario.id);
    await interact(page, control, 'Beta');

    await expect.poll(async () => (await snapshot(page)).inputs.map(({ label }) => label))
      .toEqual(['Gamma', 'Alpha', 'Delta']);
    await interact(page, control, 'Delta');

    const selection = control === 'checkbox' ? [0, '0'] : '0';
    await expect.poll(async () => (await snapshot(page)).owner.selection).toEqual(selection);
    await expect.poll(async () => (await snapshot(page)).inputs.filter(({ checked }) => checked)
      .map(({ label }) => label)).toEqual(control === 'checkbox' ? ['Alpha', 'Delta'] : ['Delta']);
  });
}
