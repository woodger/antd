import type { Page } from '@playwright/test';
import reference from '../../reference/ant-design-picker-selector-reference.json' with { type: 'json' };
import type { PickerSelectorProfile } from '../fixtures/PickerSelectorFixture.svelte';
import { expect, test } from '../test';

test.use({
  viewport: reference.reference.viewport,
  locale: reference.reference.locale,
  timezoneId: reference.reference.timezone
});

type SourceFrame = typeof reference.samples[number]['frames'][number];
type Frame = Omit<SourceFrame, 'events'> & { events: unknown[][]; };

const fixedTime = new Date(reference.reference.time);

/** Loads the published entry points with the same local day and options as the React capture. */
async function open(page: Page, profile: PickerSelectorProfile) {
  await page.clock.setFixedTime(fixedTime);
  const query = new URLSearchParams({ profile: JSON.stringify(profile) });
  await page.goto('/picker-selector.html?' + query);
  await expect(page.locator('#probe-start')).toBeAttached();
}

/** Locates the named part without assuming which wrapper renders the content. */
function control(page: Page, name: string) {
  if (name === 'shell') return page.locator('.probe-picker');
  if (name === 'clear') return page.locator('.probe-picker [data-picker-clear]');
  if (name === 'stock-suffix') return page.locator('.probe-picker .ant-picker-suffix');
  if (['start', 'end', 'outside'].includes(name)) return page.locator('#probe-' + name);
  return page.locator(`[data-probe-part="${name}"]`);
}

/** Uses hit testing so the area around the input behaves like a real mouse target. */
async function act(page: Page, [action, name]: string[]) {
  switch (action) {
    case 'initial': return;
    case 'up': await page.mouse.up(); return;
    case 'replace': await page.locator('#probe-replace').dispatchEvent('click'); return;
    case 'key': await page.keyboard.press(name); return;
  }

  const target = control(page, name);
  if (action === 'program') {
    await target.evaluate(node => (node as HTMLElement).click());
    return;
  }
  if (action === 'focus') {
    await target.focus();
    return;
  }

  await target.scrollIntoViewIfNeeded();
  const box = await target.boundingBox();
  if (!box) throw new Error(`Picker selector part ${name} has no geometry`);
  const x = name === 'shell' ? box.x + 4 : box.x + box.width / 2;
  const y = box.y + box.height / 2;

  if (action === 'tap') {
    await page.touchscreen.tap(x, y);
    return;
  }
  await page.mouse.move(x, y);
  if (action === 'click' || action === 'down') await page.mouse.down();
  if (action === 'click') await page.mouse.up();
}

/** Reads the editor values, focus, visibility, and callback order from the DOM. */
function readFrame(page: Page): Promise<Omit<Frame, 'step'>> {
  return page.evaluate(() => {
    const popup = document.querySelector('[data-picker-popup]:not([hidden]):not([inert])');
    const editors = document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
      '#probe-start, #probe-end'
    );
    const ledger = document.getElementById('probe-events')?.textContent;
    return {
      focus: window.pickerSelectorPart(document.activeElement),
      open: Boolean(popup),
      values: Array.from(editors, node => node.value),
      events: JSON.parse(ledger ?? '[]')
    };
  });
}

/** Native mouse boundaries use the selector itself as both target and currentTarget. */
function nativeMouseTarget(event: SourceFrame['events'][number]) {
  const [name, , ...details] = event;
  return name === 'enter' || name === 'leave' ? [name, 'shell', ...details] : event;
}

/** The native popover dismisses on pointer down, before the editor blurs. */
function outsideEvents(
  profile: PickerSelectorProfile, events: unknown[][], previous?: SourceFrame
) {
  const blur = profile.multiple ? ['blur', 'multiple', null]
    : profile.panel ? ['blur', 'start', null] : events.find(([name]) => name === 'blur');
  const leave = profile.portalInRoot && previous?.events.find(([name]) => name === 'leave');
  return [
    ...(leave ? [nativeMouseTarget(leave)] : []),
    ...events.filter(([name]) => name !== 'blur'),
    ...(blur ? [blur] : [])
  ];
}

/** Keeps the native multiple editor, disabled guard, and popup pointer focus behavior. */
function nativeFrames(profile: PickerSelectorProfile, frames: SourceFrame[]): Frame[] {
  return frames.map((frame, index) => {
    const [action, target] = frame.step;
    const leaving = action === 'click' && target === 'outside';
    let events: unknown[][] = frame.events.map(nativeMouseTarget);
    let { focus } = frame;

    if (profile.kind === 'date' && profile.disabled === true) {
      events = events.filter(([name]) => name !== 'open');
    }
    if (profile.multiple && action !== 'initial' && !leaving) {
      focus = 'multiple';
      events = events.flatMap(event => event[0] === 'open' && event[1] === true
        ? [['focus', 'multiple', null], event] : [event]);
    }
    if (profile.panel && target === 'panel') {
      focus = 'start';
      events = events.filter(([name]) => name !== 'focus' && name !== 'blur'
        && (name !== 'leave' || !profile.portalInRoot));
    }
    if (leaving) {
      events = outsideEvents(profile, events, frames[index - 1]);
    }

    return { ...frame, focus, events };
  });
}

for (const sample of reference.samples) {
  const profile = sample.profile as PickerSelectorProfile;
  test.describe(profile.id, () => {
    test.use({ hasTouch: Boolean(profile.touch) });

    test('Picker selector follows React', async ({ page }) => {
      await open(page, profile);
      const events: unknown[][] = [];

      for (const { step, ...frame } of nativeFrames(profile, sample.frames)) {
        await test.step(step.join(' '), async () => {
          await act(page, step);
          events.push(...frame.events);
          await expect.poll(() => readFrame(page)).toEqual({ ...frame, events });
        });
      }
    });
  });
}

const nativeClickProfiles: { profile: PickerSelectorProfile; editor: string; }[] = [
  { profile: { id: 'date', kind: 'date' }, editor: 'start' },
  { profile: { id: 'date-clock', kind: 'date', clockMode: true }, editor: 'start' },
  { profile: { id: 'range', kind: 'range' }, editor: 'end' },
  { profile: { id: 'time', kind: 'time' }, editor: 'start' },
  { profile: { id: 'time-range', kind: 'time-range' }, editor: 'end' }
];

for (const { profile, editor } of nativeClickProfiles) {
  test(`${profile.id} preserves the native onclick contract`, async ({ page }) => {
    await open(page, { ...profile, traceNative: true });
    const clockAlias = profile.kind.startsWith('time');

    await act(page, ['click', editor]);

    await expect.poll(async () => {
      const { events } = await readFrame(page);
      return events.filter(([name]) => (
        ['editor-click', 'selector-alias', 'open', 'click'].includes(String(name))
      ));
    }).toEqual(clockAlias ? [['open', true], ['selector-alias', editor, true]] : [
      ['editor-click', editor, true], ['open', true], ['click', editor, true, false, true, 0, 0]
    ]);
  });
}
