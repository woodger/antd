import type { ComponentProps } from 'svelte';
import { render } from 'svelte/server';
import { expect, expectTypeOf, it, vi } from 'vitest';
import {
  DatePicker, RangePicker, TimePicker, generatePicker,
  type DatePickerFocusEvent, type DatePickerFocusHandler, type DatePickerPicker, type RangePickerInfo
} from '@woodger/antd';
import Fixture from '../../browser/fixtures/PickerFocusFixture.svelte';
import { opaquePickerAdapter } from '../../browser/fixtures/opaque-picker-date-adapter';
import reference from '../../reference/ant-design-picker-focus-reference.json';

it('exposes typed focus hooks and keeps generated picker SSR free of focus events', () => {
  const Picker = generatePicker(opaquePickerAdapter);
  type GeneratedCalendarRange = Extract<
    ComponentProps<typeof Picker.RangePicker>, { picker?: DatePickerPicker; }
  >;

  expectTypeOf<DatePickerFocusEvent['currentTarget']>().toEqualTypeOf<EventTarget & HTMLElement>();
  expectTypeOf<ComponentProps<typeof DatePicker>['onFocus']>()
    .toEqualTypeOf<DatePickerFocusHandler | undefined>();
  expectTypeOf<ComponentProps<typeof DatePicker<true>>['onFocus']>()
    .toEqualTypeOf<DatePickerFocusHandler | undefined>();
  expectTypeOf<ComponentProps<typeof RangePicker>['onBlur']>()
    .toEqualTypeOf<DatePickerFocusHandler<RangePickerInfo> | undefined>();
  expectTypeOf<ComponentProps<typeof Picker.WeekPicker>['onBlur']>()
    .toEqualTypeOf<DatePickerFocusHandler | undefined>();
  expectTypeOf<GeneratedCalendarRange['onFocus']>()
    .toEqualTypeOf<DatePickerFocusHandler<RangePickerInfo> | undefined>();
  expectTypeOf<ComponentProps<typeof TimePicker>['onFocus']>()
    .toEqualTypeOf<ComponentProps<typeof TimePicker>['onfocus']>();

  const onFocus = vi.fn<DatePickerFocusHandler>();
  const onBlur = vi.fn<DatePickerFocusHandler<RangePickerInfo>>();
  const week = render(Picker.WeekPicker, { props: { id: 'week-focus', onFocus } }).body;
  const rangeProps: GeneratedCalendarRange = {
    id: { start: 'range-start', end: 'range-end' }, onBlur
  };
  const range = render<typeof Picker.RangePicker, GeneratedCalendarRange>(
    Picker.RangePicker, { props: rangeProps }
  ).body;

  expect(week).toContain('id="week-focus"');
  expect(range).toContain('id="range-start"');
  expect(range).toContain('id="range-end"');
  expect(onFocus).not.toHaveBeenCalled();
  expect(onBlur).not.toHaveBeenCalled();
});

for (const { id, html } of reference.ssr) {
  it(`renders the ${id} picker with composite focus hooks and no focus events`, () => {
    const sample = reference.samples.find(sample => sample.profile.id === id);
    if (!sample) {
      throw new Error('Missing the picker focus SSR profile');
    }
    const { body } = render(Fixture, { props: { profile: sample.profile } });

    expect(body).toContain('id="probe-start"');
    expect(body.includes('id="probe-end"')).toBe(html.includes('id="probe-end"'));
    expect(body.includes('<textarea')).toBe(html.includes('<textarea'));
    expect(body).toContain('id="probe-events" data-version="0">[]</output>');
    expect(body).not.toMatch(/onfocus=|onblur=/i);
  });
}
