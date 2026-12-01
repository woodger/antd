import type { Locator, Page } from '@playwright/test';
import observation from '../../reference/ant-design-select-press-events-observation.json'
  with { type: 'json' };
import surfaces from '../../reference/ant-design-select-press-surfaces-reference.json'
  with { type: 'json' };
import { expect, test } from '../test';

test.use({ viewport: { width: 980, height: 640 }, reducedMotion: 'reduce' });

/** Resolve the editor and the live popup in the packaged Select fixture. */
async function mount(page: Page, profile: string) {
  await page.goto('/select-press-events.html?' + new URLSearchParams({ profile }));
  const editor = page.locator(profile === 'raw' ? '#replacement' : '#source-search');
  const popup = page.locator('.ant-select-dropdown:popover-open');
  const option = popup.locator('.ant-select-item-option-content').first();
  await editor.waitFor();
  return { page, editor, popup, option };
}

type Fixture = Awaited<ReturnType<typeof mount>>;

/** Read the focused element, live menu and recorded native events in the same frame. */
function read(fixture: Fixture) {
  return fixture.editor.evaluate(node => {
    const active = node.ownerDocument.activeElement;
    const text = node.ownerDocument.querySelector('#press-events')?.textContent ?? '[]';
    return {
      focused: node === active ? 'editor' : active?.id || active?.localName,
      expanded: Boolean(node.ownerDocument.querySelector('.ant-select-dropdown:popover-open')),
      events: JSON.parse(text) as unknown[][]
    };
  });
}

/** Use the real mouse for separate press and release frames. */
async function press(page: Page, target: Locator) {
  await target.hover();
  await page.mouse.down();
}

function withoutTarget(events: readonly unknown[][]) {
  return events.map(entry => entry.slice(0, 3));
}

for (const { profile, steps } of observation.react) {
  test(`matches the Select press and release sequence for ${profile}`, async ({ page }) => {
    const fixture = await mount(page, profile);
    const eventLog: unknown[][] = [];

    for (const { action, events, focused, expanded } of steps) {
      if (action.endsWith('press')) {
        await press(page, action.startsWith('option') ? fixture.option : fixture.editor);
      }
      else {
        await page.mouse.up();
      }
      eventLog.push(...events);

      await expect.poll(async () => {
        const frame = await read(fixture);
        return { ...frame, events: withoutTarget(frame.events) };
      }, { message: action }).toEqual({ focused: focused ? 'editor' : 'body', expanded, events: eventLog });
    }
  });
}

/** Identify a selector affix or a popup surface by the action in the React capture. */
function surface(fixture: Fixture, action: string) {
  if (action.includes('prefix')) return fixture.page.locator('#leading');
  if (action.includes('suffix')) return fixture.page.locator('#trailing');
  if (action.startsWith('clear')) return fixture.page.locator('#clear-icon');
  if (action.startsWith('footer')) return fixture.page.locator('#footer-action');
  if (action.startsWith('empty')) return fixture.popup.locator('.ant-select-item-empty');
  return action.startsWith('option') ? fixture.option : fixture.editor;
}

/** Replay each independently recorded real mouse or touch action. */
async function replay(
  fixture: Fixture, profile: string, steps: (typeof surfaces.react)[number]['steps']
) {
  const eventLog: unknown[][] = [];
  for (const { action, events, focused, expanded } of steps) {
    if (action.endsWith('press')) {
      await press(fixture.page, surface(fixture, action));
    }
    else if (action.endsWith('tap')) {
      await surface(fixture, action).tap();
    }
    else {
      await fixture.page.mouse.up();
    }
    const stepEvents = withoutTarget(events);
    // Authored native handlers also see the popup when its DOM is inside their raw root.
    if (profile === 'raw' && action === 'option press') {
      stepEvents.push(['own-down', 'replacement', true]);
    }
    if (profile === 'raw' && action === 'option release') {
      const close = stepEvents.findIndex(([name, state]) => name === 'open' && state === false);
      if (close < 0) throw new Error('Missing the deferred close in the raw Select capture');
      stepEvents.splice(close, 0, ['own-click', 'replacement', false]);
    }
    eventLog.push(...stepEvents);

    await expect.poll(async () => {
      const frame = await read(fixture);
      return { ...frame, events: withoutTarget(frame.events) };
    }, { message: action }).toEqual({ focused, expanded, events: eventLog });
  }
}

for (const { profile, steps } of surfaces.react.filter(item => item.profile !== 'touch')) {
  test(`matches the measured mouse sequence on Select ${profile}`, async ({ page }) => {
    const fixture = await mount(page, profile);

    await replay(fixture, profile, steps);
  });
}

test.describe('touch press', () => {
  test.use({ hasTouch: true });

  test('keeps the editor focused and reports the native tap through mousedown', async ({ page }) => {
    const fixture = await mount(page, 'touch');
    const sample = surfaces.react.find(item => item.profile === 'touch');
    if (!sample) throw new Error('Missing the pinned touch capture');

    await replay(fixture, sample.profile, sample.steps);
  });
});

test('retains the editor’s native cancellation and currentTarget', async ({ page }) => {
  const fixture = await mount(page, 'native');

  await fixture.editor.click();

  await expect.poll(() => read(fixture)).toMatchObject({
    expanded: false,
    events: [
      ['native-down', 'editor', true, 'source-search'],
      ['down', 'selector', true, 'source-search'],
      ['native-click', 'editor', true, 'source-search'],
      ['click', 'selector', true, 'source-search']
    ]
  });
});

test('reports one opening request before a controlled press', async ({ page }) => {
  const fixture = await mount(page, 'controlled');

  await press(page, fixture.editor);
  await expect.poll(() => read(fixture)).toEqual({
    focused: 'editor', expanded: false,
    events: [['open', true], ['down', 'selector', false, 'source-search']]
  });
  await page.mouse.up();

  await expect.poll(() => read(fixture)).toEqual({
    focused: 'editor', expanded: false,
    events: [
      ['open', true], ['down', 'selector', false, 'source-search'],
      ['click', 'selector', false, 'source-search']
    ]
  });
});

test('reports the physical prefix click after forwarding legacy background activation', async ({ page }) => {
  const fixture = await mount(page, 'prefix-click-only');

  await press(page, page.locator('#leading'));
  await expect.poll(() => read(fixture)).toEqual({
    focused: 'editor', expanded: true, events: [['open', true]]
  });
  await page.mouse.up();

  await expect.poll(() => read(fixture)).toEqual({
    focused: 'editor', expanded: true,
    events: [['open', true], ['click', 'selector', false, 'leading']]
  });
});

test('keeps a nested option click in its popup even when onChange detaches it', async ({ page }) => {
  const fixture = await mount(page, 'detach');
  await fixture.editor.click();
  await expect(fixture.popup).toBeVisible();

  await fixture.option.click();

  await expect.poll(async () => {
    const frame = await read(fixture);
    return { ...frame, events: withoutTarget(frame.events) };
  }).toEqual({
    focused: 'editor', expanded: false,
    events: [
      ['open', true], ['down', 'selector', false], ['click', 'selector', false],
      ['down', 'popup', true], ['change', 'a']
    ]
  });
});

test('updates the native popup listener while the field is mounted', async ({ page }) => {
  const fixture = await mount(page, 'lifecycle');
  const action = page.locator('#change-listener');
  await fixture.editor.click();
  await action.evaluate((button: HTMLButtonElement) => button.click());

  await fixture.option.click();

  await expect.poll(async () => withoutTarget((await read(fixture)).events)).toEqual([
    ['open', true], ['down', 'selector', false], ['click', 'selector', false],
    ['change', 'a'], ['open', false]
  ]);
  await action.evaluate((button: HTMLButtonElement) => button.click());
  await fixture.editor.click();

  await fixture.option.click();

  await expect.poll(async () => withoutTarget((await read(fixture)).events)).toEqual([
    ['open', true], ['down', 'selector', false], ['click', 'selector', false],
    ['change', 'a'], ['open', false], ['open', true], ['updated-down', 'selector', false],
    ['click', 'selector', false], ['updated-down', 'popup', true], ['open', false]
  ]);
});
