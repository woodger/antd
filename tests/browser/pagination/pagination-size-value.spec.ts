import type { Page } from '@playwright/test';
import reference from '../../reference/ant-design-pagination-size-value-reference.json' with { type: 'json' };
import labeledReference from '../../reference/ant-design-pagination-labeled-size-reference.json'
  with { type: 'json' };
import type { PaginationSizeValueCase } from '../fixtures/PaginationSizeValueFixture.svelte';
import { expect, test } from '../test';

test.use({ viewport: reference.reference.viewport, locale: 'en-US', timezoneId: 'UTC' });

const editor = (page: Page) => page.locator('.probe-pager [role="combobox"]');
const numericCallbacks = new Set(['active', 'select-change', 'select']);
const samples = [
  ...reference.samples.filter(({ sample }) => sample.local !== 'labeled'),
  ...labeledReference.counterpart,
  labeledReference.primitive
];
type SourceFrame = (typeof samples)[number]['frames'][number];
const searchProfiles = new Set(['labeled-provider', labeledReference.nativePrimitive.profile.id]);

/** Opens the public package fixture with its original provider and local Select records. */
async function open(page: Page, profile: PaginationSizeValueCase) {
  const query = new URLSearchParams({ profile: JSON.stringify(profile) });
  await page.goto('/pagination-size-value.html?' + query);
  await expect(page.locator('[data-probe-range]')).toBeVisible();
}

/** Operates on the native control so focus and popup requests are included. */
async function act(page: Page, step: string, profile: PaginationSizeValueCase) {
  switch (step) {
    case 'open': await editor(page).click(); break;
    case 'search': await editor(page).fill(profile.search ?? ''); break;
    case 'choose': await page.getByRole('option', { name: profile.choose, exact: true }).click(); break;
    case 'clear': {
      const control = page.locator('.probe-pager .ant-select');
      await control.hover();
      await control.getByRole('button', { name: 'Clear', exact: true }).click();
      break;
    }
  }
}

/** Captures the selected display, page window, option order, and public callbacks. */
function readFrame(page: Page) {
  return page.evaluate(() => {
    const field = document.querySelector('.probe-pager [role="combobox"]');
    const select = field?.closest('.ant-select');
    const selected = select?.querySelector('.ant-select-content');
    const popup = document.querySelector('.ant-select-dropdown:popover-open');
    const options = popup?.querySelectorAll('.ant-select-item-option-content') ?? [];
    const simple = document.querySelector('.probe-pager .ant-pagination-simple-pager');
    const count = document.querySelector('[data-probe-range]')?.textContent;
    const ledger = document.getElementById('probe-events')?.textContent;

    return {
      label: field?.getAttribute('aria-label') ?? null,
      selected: selected?.textContent ?? null,
      disabled: field?.hasAttribute('disabled') ?? false,
      ownerClass: field?.closest('.provider-control') ? 'provider'
        : field?.closest('.local-control') ? 'local' : null,
      page: document.querySelector('.probe-pager [aria-current="page"]')?.textContent
        ?? simple?.querySelector('input')?.value ?? simple?.textContent ?? null,
      range: count ?? null,
      focused: field !== null && document.activeElement === field,
      open: field?.getAttribute('aria-expanded') === 'true',
      options: Array.from(options, node => node.textContent),
      events: JSON.parse(ledger ?? '[]')
    };
  });
}

/** Adapts the raw Select key while keeping the option record and Svelte's binding callback. */
function sizeNotifications(events: SourceFrame['events']) {
  const notifications: unknown[][] = events.map(event => {
    const [name, value, ...data] = event;
    if (typeof name !== 'string' || !numericCallbacks.has(name)) {
      return event;
    }

    const key = value !== null && typeof value === 'object' && 'value' in value
      ? value.value : value;
    return typeof key === 'string' || typeof key === 'number' ? [name, Number(key), ...data] : event;
  });
  const selectedAt = notifications.findIndex(([name]) => name === 'select-change' || name === 'select');
  if (selectedAt !== -1) {
    const [, value] = notifications[selectedAt];
    notifications.splice(selectedAt, 0, ['value', value]);
  }
  return notifications;
}

/** Compares the numeric pager contract even when the Source callback returns NaN. */
function expectedFrame(
  frame: SourceFrame, initial: SourceFrame, profile: PaginationSizeValueCase
) {
  const label = frame.label === 'Page Size' ? 'Items per page' : frame.label;
  if (frame.step === 'clear' || frame.step === 'choose' && profile.local === 'mapped-invalid') {
    return {
      ...frame, label, page: initial.page, range: initial.range, selected: initial.selected,
      events: frame.step === 'clear' ? [['clear']] : [['active', null], ['open', false]]
    };
  }
  const events = sizeNotifications(frame.events);
  if (frame.step === 'choose' && searchProfiles.has(profile.id)) {
    // The primitive baseline closes before reporting the active option after search resets.
    const nativeChoice = labeledReference.nativePrimitive.frames.find(state => state.step === 'choose');
    if (!nativeChoice) throw new Error('Missing the primitive search selection capture');

    const nativeClose = nativeChoice.events.slice(-2);
    expect(events.slice(-2).reverse()).toEqual(nativeClose);
    events.splice(-2, 2, ...nativeClose);
  }
  return { ...frame, label, events };
}

for (const { sample, frames } of samples) {
  test(`Pagination keeps the numeric page size for ${sample.id}`, async ({ page }) => {
    const profile = sample as PaginationSizeValueCase;
    await open(page, profile);
    const events: unknown[][] = [];

    for (const source of frames) {
      const { step, events: next, ...frame } = expectedFrame(source, frames[0], profile);
      await test.step(step, async () => {
        await act(page, step, profile);
        events.push(...next);
        await expect.poll(() => readFrame(page)).toEqual({ ...frame, events });
      });
    }
  });
}
