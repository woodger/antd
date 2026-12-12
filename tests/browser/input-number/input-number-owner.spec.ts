import type { Page } from '@playwright/test';
import { expect, test } from '../test';
import reference from '../../reference/ant-design-input-number-owner-reference.json' with { type: 'json' };

type Profile = (typeof reference.profiles | typeof reference.observations)[number];
type EventLog = unknown[][];

test.use({ viewport: reference.reference.viewport, locale: 'en-US', reducedMotion: 'reduce' });

/** Reads the mounted input and the callbacks reported by the consumer. */
function snapshot(page: Page) {
  return page.evaluate(() => {
    const input = document.querySelector<HTMLInputElement>('#input-number-owner-fixture [role="spinbutton"]');
    return {
      owner: JSON.parse(document.getElementById('owner-state')?.textContent ?? 'null'),
      input: input && { text: input.value, value: input.getAttribute('aria-valuenow'),
        focused: document.activeElement === input },
      events: JSON.parse(document.getElementById('owner-events')?.textContent ?? '[]') as EventLog
    };
  });
}

/** Reads the state and callbacks shared with the React API. */
async function readReactContract(page: Page) {
  const { events, ...state } = await snapshot(page);
  return { ...state, events: events.filter(([kind]) => kind !== 'binding' && kind !== 'value') };
}

/** Runs the same native input events and controlled hold timing as the source capture. */
async function interact(page: Page, action: string): Promise<boolean | null> {
  const [kind, argument] = action.split(':', 2);
  const input = page.getByRole('spinbutton', { name: 'Owner number', exact: true });
  switch (kind) {
    case 'press':
      await input.press(argument);
      break;
    case 'fill':
      await input.fill(argument);
      break;
    case 'compose':
      await input.dispatchEvent('compositionstart');
      await input.fill(argument);
      await input.dispatchEvent('compositionend');
      break;
    case 'wheel':
      await input.focus();
      return input.evaluate((input, up) => {
        const event = new WheelEvent('wheel', { deltaY: up ? -1 : 1, bubbles: true, cancelable: true });
        return !input.dispatchEvent(event);
      }, argument === 'up');
    case 'down': {
      const box = await page.locator('#input-number-owner-fixture .ant-input-number-action-up').boundingBox();
      if (!box) throw new Error('Missing step button');
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      break;
    }
    case 'release':
      await page.mouse.up();
      break;
    case 'advance':
      await page.clock.runFor(Number(argument));
      break;
  }
  return null;
}

/** Normalizes the Svelte Enter callback's native input event target. */
function nativeEnter(events: EventLog) {
  return events.map(entry => {
    if (entry[0] !== 'enter') return entry;

    expect(entry[3]).toBe('DIV');
    return [...entry.slice(0, 3), 'INPUT'];
  });
}

/** Opens the real package fixture and uses a paused clock for timer profiles. */
async function open(page: Page, profile: Profile) {
  await page.goto('/?fixture=input-number-owner&profile=' + profile.scenario.id);
  const input = page.getByRole('spinbutton', { name: 'Owner number', exact: true });
  await expect(input).toBeVisible();

  if (profile.scenario.actions.some(action => action.startsWith('advance:'))) {
    const time = new Date('2026-11-01T00:00:00Z');
    const start = new Date(time.getTime() - 60000);
    await page.clock.install({ time: start });
    await page.clock.pauseAt(time);
  }
}

for (const profile of reference.profiles) {
  test('InputNumber completes the originating action during ' + profile.scenario.id, async ({ page }) => {
    await open(page, profile);

    for (const { action, errors, events, canceled, ...state } of profile.frames) {
      await test.step(action, async () => {
        expect(errors).toEqual([]);
        expect(await interact(page, action)).toBe(canceled);
        await expect.poll(() => readReactContract(page))
          .toEqual({ ...state, events: nativeEnter(events) });
      });
    }
  });
}

for (const profile of reference.observations.filter(({ scenario }) => scenario.observation === 'late-callbacks')) {
  test('InputNumber completes only the current action during ' + profile.scenario.id, async ({ page }) => {
    const { frames } = profile;
    const first = frames[1];
    const last = frames[frames.length - 1];
    expect(last.events.length).toBeGreaterThan(first.events.length);
    await open(page, profile);

    for (const { action } of frames.slice(1)) {
      await interact(page, action);
      await expect.poll(() => readReactContract(page))
        .toEqual({ owner: first.owner, input: null, events: first.events });
    }
  });
}

test('InputNumber commits the originating Enter draft and displays the newer owner value', async ({ page }) => {
  const observed = reference.observations.find(({ scenario }) => scenario.observation === 'stale-editor');
  if (!observed) throw new Error('Missing switched Enter value observation');
  const [mount, draft, enter] = observed.frames;
  expect([mount.action, draft.action, enter.action]).toEqual(['mount', 'fill:99', 'press:Enter']);
  expect(enter.input).toEqual({ text: '1', value: '7', focused: true });
  await open(page, observed);
  await interact(page, draft.action);
  await interact(page, enter.action);

  await expect.poll(() => readReactContract(page)).toEqual({
    owner: enter.owner,
    input: { text: '7', value: '7', focused: true },
    events: nativeEnter(enter.events)
  });
});

test('InputNumber completes onChange and onInput when the binding unmounts the input', async ({ page }) => {
  await page.goto('/?fixture=input-number-owner&profile=typing-unmounts-during-change&phase=binding');
  await interact(page, 'fill:2.50');

  await expect.poll(async () => (await snapshot(page)).events).toEqual([
    ['binding', 0, 2.5], ['change', 0, 2.5], ['input', 0, '2.50']
  ]);
  await expect(page.getByRole('spinbutton')).toHaveCount(0);
});

test('InputNumber completes onStep when onValueChange unmounts the input', async ({ page }) => {
  await page.goto('/?fixture=input-number-owner&profile=keyboard-unmounts-during-change&phase=value');
  await interact(page, 'press:ArrowUp');

  await expect.poll(async () => (await snapshot(page)).events).toEqual([
    ['key', 0, 'ArrowUp'], ['binding', 0, 2], ['change', 0, 2], ['value', 0, 2],
    ['step', 0, 2, 1, 'up', 'keyboard']
  ]);
  await expect(page.getByRole('spinbutton')).toHaveCount(0);
});

test('InputNumber rounds the draft after a synchronous blur of a mounted editor', async ({ page }) => {
  await page.goto('/?fixture=input-number-owner&profile=rounded-draft-unmounts-during-change&phase=blur');
  await interact(page, 'fill:2.55');

  const input = page.getByRole('spinbutton', { name: 'Owner number', exact: true });
  await expect(input).not.toBeFocused();
  await expect(input).toHaveValue('2.6');
  await expect(input).toHaveAttribute('aria-valuenow', '2.6');
  await expect.poll(async () => (await snapshot(page)).events).toEqual([
    ['binding', 0, 2.55], ['change', 0, 2.55], ['value', 0, 2.55], ['input', 0, '2.55'],
    ['binding', 0, 2.6], ['change', 0, 2.6], ['value', 0, 2.6]
  ]);
});

test('InputNumber instance methods still reach the same editor after a spread props replacement', async ({ page }) => {
  await page.goto('/?fixture=input-number-owner&profile=typing-keeps-originating-handler');
  const input = page.getByRole('spinbutton', { name: 'Owner number', exact: true });
  const original = await input.elementHandle();
  await interact(page, 'fill:2.50');

  await page.getByRole('button', { name: 'Blur number', exact: true }).dispatchEvent('click');
  await expect(input).not.toBeFocused();
  await page.getByRole('button', { name: 'Focus number', exact: true }).dispatchEvent('click');
  await expect(input).toBeFocused();
  expect(await input.evaluate((node, before) => node === before, original)).toBe(true);
  expect(await input.evaluate((node: HTMLInputElement) => [node.selectionStart, node.selectionEnd]))
    .toEqual([0, 3]);
});
