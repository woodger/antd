import type { Dayjs } from 'dayjs';
import type { ComponentProps } from 'svelte';
import { render } from 'svelte/server';
import { expect, expectTypeOf, it } from 'vitest';
import {
  DatePicker, RangePicker, TimePicker, TimeRangePicker, generatePicker, type TimeRangePickerProps
} from '@woodger/antd';
import PickerPanelValueFixture, {
  type PickerPanelValueProfile
} from '../../browser/fixtures/PickerPanelValueFixture.svelte';
import { opaqueDate, opaquePickerAdapter, type OpaquePickerDate }
  from '../../browser/fixtures/opaque-picker-date-adapter';
import reference from '../../reference/ant-design-picker-panel-value-reference.json';

it('types nullable panel dates and renders their fallbacks with a custom adapter', () => {
  const Picker = generatePicker(opaquePickerAdapter);

  expectTypeOf<ComponentProps<typeof DatePicker>['defaultValue']>()
    .toEqualTypeOf<Dayjs | null | undefined>();
  expectTypeOf<ComponentProps<typeof DatePicker<true>>['pickerValue']>()
    .toEqualTypeOf<Dayjs | null | undefined>();
  expectTypeOf<ComponentProps<typeof TimePicker>['defaultPickerValue']>()
    .toEqualTypeOf<Dayjs | null | undefined>();
  expectTypeOf<ComponentProps<typeof RangePicker>['pickerValue']>()
    .toEqualTypeOf<Dayjs | [Dayjs, Dayjs] | null | undefined>();
  expectTypeOf<ComponentProps<typeof TimeRangePicker>['defaultPickerValue']>()
    .toEqualTypeOf<Dayjs | [Dayjs, Dayjs] | null | undefined>();
  expectTypeOf<ComponentProps<typeof Picker>['defaultPickerValue']>()
    .toEqualTypeOf<OpaquePickerDate | null | undefined>();
  expectTypeOf<ComponentProps<typeof Picker.RangePicker>['pickerValue']>()
    .toEqualTypeOf<OpaquePickerDate | [OpaquePickerDate, OpaquePickerDate] | null | undefined>();

  const start = opaqueDate('2024-04-10T07:15:31Z');
  const end = opaqueDate('2024-06-23T19:42:54Z');
  const time: TimeRangePickerProps<'time', OpaquePickerDate> & { picker: 'time'; } = {
    picker: 'time', open: true, format: 'HH:mm:ss',
    defaultValue: [start, end], defaultPickerValue: null, pickerValue: null
  };

  const calendar = render(Picker, { props: {
    open: true, format: 'YYYY-MM-DD', defaultValue: null,
    defaultPickerValue: null, pickerValue: null
  } }).body;
  const range = render<typeof Picker.RangePicker, typeof time>(Picker.RangePicker, {
    props: time
  }).body;

  expect(calendar).toContain('data-picker-date="2024-06-19"');
  expect(range).toContain('ant-picker-time-panel');
  expect(range).toContain('value="07:15:31"');
  expect(range).toContain('value="19:42:54"');
});

for (const source of reference.ssr) {
  it(`renders ${source.id} without server callbacks`, () => {
    const sample = [...reference.samples, ...reference.observations].find(
      row => row.profile.id === source.id
    );
    if (!sample) {
      throw new Error('Missing the picker SSR profile');
    }
    const profile = sample.profile as PickerPanelValueProfile;
    const editorCount = profile.kind.endsWith('range') ? 2 : 1;

    const { body } = render(PickerPanelValueFixture, { props: { profile } });

    expect(body.match(/id="probe-(?:start|end)"/g)).toHaveLength(editorCount);
    expect(body).toContain('id="probe-events">[]</output>');
    if (source.errors.length) {
      expect(source.errors[0][0]).toBe('TypeError');
      expect(source.editors).toBe(0);
    }
    else {
      expect(source.editors).toBe(editorCount);
    }
  });
}
