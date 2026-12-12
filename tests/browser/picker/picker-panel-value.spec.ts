import type { Page } from '@playwright/test';
import reference from '../../reference/ant-design-picker-panel-value-reference.json' with { type: 'json' };
import type { PickerPanelValueProfile } from '../fixtures/PickerPanelValueFixture.svelte';
import { expect, test } from '../test';

test.use({
  viewport: reference.reference.viewport,
  locale: reference.reference.locale,
  timezoneId: reference.reference.timezone
});

type SourceFrame = typeof reference.samples[number]['frames'][number]
  | typeof reference.observations[number]['frames'][number];
type Frame = Omit<SourceFrame, 'events'> & { events: unknown[][]; };
const fixedTime = new Date(reference.reference.time);

/** Renders one profile using the package entry points and the same clock as React. */
async function open(page: Page, profile: PickerPanelValueProfile) {
  await page.clock.setFixedTime(fixedTime);
  const query = new URLSearchParams({ profile: JSON.stringify(profile) });
  await page.goto('/picker-panel-value.html?' + query);
  await expect(page.locator('#probe-start')).toBeAttached();
}

/** Runs an action against a visible editor, panel control, or picker owner. */
async function act(page: Page, [action, target]: (string | number)[]) {
  switch (action) {
    case 'click':
      await page.locator('#probe-' + target).click();
      break;
    case 'focus':
      await page.locator('#probe-' + target).focus();
      break;
    case 'next': {
      const custom = page.locator('[data-cursor]:visible');
      if (await custom.count()) {
        await custom.nth(Number(target)).dispatchEvent('click');
      }
      else {
        await page.locator('.ant-picker-header-next-btn:visible').last().click();
      }
      break;
    }
    case 'owner': {
      const owner = page.locator('#probe-owner');
      await owner.evaluate((node, next) => { node.dataset.action = String(next); }, target);
      await owner.dispatchEvent('click');
      break;
    }
    case 'initial': break;
    default: throw new Error('Unexpected panel date action: ' + action);
  }
}

/** Reads viewed dates and selected values independently of the component's internal state. */
function readFrame(page: Page) {
  return page.evaluate(() => {
    const panel = document.querySelector('[data-picker-popup]:not([hidden]):not([inert])');
    const cursors = [...panel?.querySelectorAll('[data-cursor]') ?? []]
      .map(node => node.getAttribute('data-cursor'));
    const headers = [...panel?.querySelectorAll<HTMLElement>('.ant-picker-header-view') ?? []]
      .map(node => node.innerText.replace(/\s+/g, ''));
    const editors = document.querySelectorAll<HTMLInputElement>('#probe-start, #probe-end');
    const active = document.activeElement;
    const log = document.getElementById('probe-events')?.textContent;

    return {
      focus: active?.id || (panel?.contains(active) ? 'panel' : active?.localName),
      open: Boolean(panel), values: Array.from(editors, node => node.value), cursors, headers,
      events: JSON.parse(log ?? '[]'), mounted: Boolean(editors.length), errors: []
    };
  });
}

/** Native popovers reset on reopening and keep the editor focused during header navigation. */
function pickerFrames(profile: PickerPanelValueProfile, frames: SourceFrame[]): Frame[] {
  return frames.map((frame, index) => {
    const [action, target] = frame.step;
    if (action === 'click' && target === 'outside') {
      const events = frame.events.filter(([name, , source]) => name !== 'picker' || source !== 'reset');
      return { ...frame, events };
    }

    const previous = frames[index - 1];
    const reopening = action === 'click' && previous?.step[1] === 'outside';
    const reset = reopening && previous.events.find(
      ([name, , source]) => name === 'picker' && source === 'reset'
    );
    if (reset && reset[3] === target) {
      return { ...frame, events: [...frame.events, reset] };
    }

    if (reopening && target === 'start' && profile.id === 'range-scalar-default') {
      // Reopening the start leaves the end on the view last reached by navigation.
      return { ...frame, events: [
        ['open', true], ['picker', ['2024-02-14', '2024-06-23'], 'reset', 'start', ['date', 'date']]
      ] };
    }
    if (profile.builtin && action === 'next') {
      return { ...frame, focus: 'probe-end' };
    }
    return frame;
  });
}

/** Replays the full measured sequence and checks that navigation keeps the original fields. */
async function compare(page: Page, profile: PickerPanelValueProfile, frames: Frame[]) {
  await open(page, profile);
  const editors = page.locator('#probe-start, #probe-end');
  const original = await editors.elementHandles();
  const events: unknown[][] = [];

  for (const { step, ...frame } of frames) {
    await test.step(step.join(' '), async () => {
      await act(page, step);
      events.push(...frame.events);

      await expect.poll(() => readFrame(page)).toEqual({ ...frame, events });
    });
  }

  for (let index = 0; index < original.length; index += 1) {
    expect(await editors.nth(index).evaluate((node, previous) => node === previous, original[index]))
      .toBe(true);
  }
}

for (const { profile, frames } of reference.samples) {
  test(`Picker panel values follow React for ${profile.id}`, async ({ page }) => {
    const props = profile as PickerPanelValueProfile;
    await compare(page, props, pickerFrames(props, frames));
  });
}

/** Releasing control resumes the local dates and lets the same open panel navigate. */
function releasedFrames(id: string, frames: SourceFrame[], useNull: boolean): Frame[] {
  const failure = frames.at(-1);
  const before = frames.at(-2);
  if (!failure || !before || failure.mounted || failure.errors[0]?.[0] !== 'TypeError') {
    throw new Error('Missing the captured upstream release failure');
  }

  const step = useNull ? ['owner', 'null'] : failure.step;
  const single = id === 'single-release';
  const start = id === 'range-release-end' ? '2024-03-19' : '2024-04-10';
  const released = { ...before, step, events: [], cursors: single ? ['2024-02-14']
    : ['2024-06-23', '2024-07-23'] };
  const event = single ? ['picker', '2024-03-14', 'panel', null, 'date']
    : ['picker', [start, '2024-07-23'], 'panel', 'end', ['date', 'date']];
  const next = { ...released, step: ['next', 0], events: [event], cursors: single ? ['2024-03-14']
    : ['2024-07-23', '2024-08-23'] };

  return [...frames.slice(0, -1), released, next];
}

for (const { profile, frames } of reference.observations.filter(row => row.profile.id.includes('-release'))) {
  test(`Picker navigates after the owner releases ${profile.id}`, async ({ page }) => {
    await compare(page, profile as PickerPanelValueProfile, releasedFrames(profile.id, frames, false));
  });
  if (profile.id !== 'range-release-end') {
    test(`Picker releases ${profile.id} when the owner sets null`, async ({ page }) => {
      await compare(page, profile as PickerPanelValueProfile, releasedFrames(profile.id, frames, true));
    });
  }
}

for (const { profile } of reference.observations.filter(row => row.profile.id.includes('-null-'))) {
  test(`Picker treats a nullable panel option as omitted for ${profile.id}`, async ({ page }) => {
    const example = reference.samples.find(row => row.profile.id === profile.kind + '-omitted');
    if (!example) throw new Error('Missing a source profile with omitted panel options');

    await compare(page, profile as PickerPanelValueProfile, example.frames);
  });
}
