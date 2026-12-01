import type { ComponentProps } from 'svelte';
import type { HTMLAttributes, HTMLInputAttributes } from 'svelte/elements';
import { render } from 'svelte/server';
import { expect, expectTypeOf, it } from 'vitest';
import { DatePicker, RangePicker, TimePicker, TimeRangePicker, generatePicker } from '@woodger/antd';
import PickerSelectorFixture, {
  type PickerSelectorProfile
} from '../../browser/fixtures/PickerSelectorFixture.svelte';
import { opaquePickerAdapter } from '../../browser/fixtures/opaque-picker-date-adapter';
import reference from '../../reference/ant-design-picker-selector-reference.json';

it('separates selector mouse events from native editor events in the package types', () => {
  type Selector = HTMLAttributes<HTMLDivElement>;
  const Picker = generatePicker(opaquePickerAdapter);

  expectTypeOf<ComponentProps<typeof DatePicker>['onClick']>().toEqualTypeOf<Selector['onclick']>();
  expectTypeOf<ComponentProps<typeof DatePicker>['onclick']>()
    .toEqualTypeOf<HTMLInputAttributes['onclick']>();
  expectTypeOf<ComponentProps<typeof DatePicker<true>>['onMouseEnter']>()
    .toEqualTypeOf<Selector['onmouseenter']>();
  expectTypeOf<ComponentProps<typeof RangePicker>['onMouseDown']>()
    .toEqualTypeOf<Selector['onmousedown']>();
  expectTypeOf<ComponentProps<typeof TimePicker>['onMouseLeave']>()
    .toEqualTypeOf<Selector['onmouseleave']>();
  expectTypeOf<ComponentProps<typeof TimeRangePicker>['onclick']>()
    .toEqualTypeOf<Selector['onclick']>();
  expectTypeOf<ComponentProps<typeof Picker.RangePicker>['onClick']>()
    .toEqualTypeOf<Selector['onclick']>();

  const onClick = () => { throw new Error('SSR picker must not emit mouse events'); };
  const { body } = render(Picker, { props: { open: true, onClick, onMouseDown: onClick } });

  expect(body).toContain('aria-expanded="true"');
  expect(body).toContain('data-picker-popup');
});

for (const source of reference.ssr) {
  it(`renders ${source.id} without callbacks during SSR`, () => {
    const sample = reference.samples.find(row => row.profile.id === source.id);
    if (!sample) throw new Error('Missing picker selector profile');
    const profile = sample.profile as PickerSelectorProfile;

    const { body } = render(PickerSelectorFixture, { props: { profile } });

    expect(body.match(/id="probe-(?:start|end)"/g)).toHaveLength(source.editors);
    expect(body).toContain(`id="probe-events">${JSON.stringify(source.events)}</output>`);
  });
}
