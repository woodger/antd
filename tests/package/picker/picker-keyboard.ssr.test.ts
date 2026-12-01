import type { ComponentProps } from 'svelte';
import { render } from 'svelte/server';
import { expect, expectTypeOf, it, vi } from 'vitest';
import {
  DatePicker, RangePicker, generatePicker,
  type DatePickerKeyboardEvent, type DatePickerPicker
} from '@woodger/antd';
import PickerKeyboardFixture from '../../browser/fixtures/PickerKeyboardFixture.svelte';
import { opaquePickerAdapter } from '../../browser/fixtures/opaque-picker-date-adapter';
import reference from '../../reference/ant-design-picker-keyboard-reference.json';

it('types a single native key argument on calendars and generated pickers', () => {
  const Picker = generatePicker(opaquePickerAdapter);
  type GeneratedCalendarRange = Extract<
    ComponentProps<typeof Picker.RangePicker>, { picker?: DatePickerPicker; }
  >;
  type KeyboardHandler = (event: DatePickerKeyboardEvent) => void;
  const onKeyDown = vi.fn<KeyboardHandler>();

  expectTypeOf<Parameters<NonNullable<ComponentProps<typeof DatePicker>['onKeyDown']>>>()
    .toEqualTypeOf<[event: DatePickerKeyboardEvent]>();
  expectTypeOf<ComponentProps<typeof DatePicker<true>>['onKeyDown']>()
    .toEqualTypeOf<KeyboardHandler | undefined>();
  expectTypeOf<ComponentProps<typeof RangePicker>['onKeyDown']>()
    .toEqualTypeOf<KeyboardHandler | undefined>();
  expectTypeOf<GeneratedCalendarRange['onKeyDown']>()
    .toEqualTypeOf<KeyboardHandler | undefined>();

  const body = render(Picker.WeekPicker, { props: { id: 'week-key', onKeyDown } }).body;

  expect(body).toContain('id="week-key"');
  expect(onKeyDown).not.toHaveBeenCalled();
});

for (const { id, html } of reference.ssr) {
  it(`renders ${id} with keyboard hooks and no server events`, () => {
    const sample = reference.samples.find(sample => sample.profile.id === id);
    if (!sample) {
      throw new Error('Missing the picker keyboard SSR profile');
    }

    const { body } = render(PickerKeyboardFixture, { props: { profile: sample.profile } });

    expect(body).toContain('id="probe-start"');
    expect(body.includes('id="probe-end"')).toBe(html.includes('id="probe-end"'));
    expect(body).toContain('id="probe-events" data-version="0">[]</output>');
    expect(body).not.toMatch(/onkeydown=/i);
  });
}
