import { TimePicker, type TimePickerMultipleProps } from '@woodger/antd';
import type { ComponentProps } from 'svelte';
import { render } from 'svelte/server';
import { expect, expectTypeOf, it } from 'vitest';
import Fixture from '../../browser/fixtures/StandaloneMultipleTimeFixtures.svelte';

it('keeps scalar inference and accepts an explicit multiple TimePicker type', () => {
  expectTypeOf<ComponentProps<typeof TimePicker>['multiple']>().toEqualTypeOf<false | undefined>();
  expectTypeOf<ComponentProps<typeof TimePicker<true>>['value']>()
    .toEqualTypeOf<TimePickerMultipleProps['value']>();
  expectTypeOf<ComponentProps<typeof TimePicker<true>>['onChange']>()
    .toEqualTypeOf<TimePickerMultipleProps['onChange']>();

  const { body } = render(Fixture, { props: { open: true } });

  expect(body).toContain('probe-layer-outer-filled');
  expect(body).toContain('probe-layer-small-filled');
  expect(body).toContain('probe-layer-local-filled');
  expect(body).toContain('border-radius:11px');
  expect(body).toContain('padding-inline:12px');
  expect(body).toContain('name="time"');
  expect(body).toContain('value="10:23:44,08:31:25"');
  expect(body).toContain('ant-picker-time-panel');
  expect(body).toContain('ant-picker-ok');
  expect(body.match(/data-picker-selection-tag\b/g)).toHaveLength(2);
});
