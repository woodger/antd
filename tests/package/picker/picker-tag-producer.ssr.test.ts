import dayjs, { type Dayjs } from 'dayjs';
import {
  DatePicker, generatePicker, TimePicker, MonthPicker, DatePickerTimePicker,
  type DatePickerMultipleProps, type DatePickerTagContext, type TimePickerMultipleProps
} from '@woodger/antd';
import { createRawSnippet, type Snippet } from 'svelte';
import { render } from 'svelte/server';
import { describe, expect, expectTypeOf, it } from 'vitest';
import { opaqueDate, opaquePickerAdapter, type OpaquePickerDate } from '../../browser/fixtures/opaque-picker-date-adapter';
import registry from '../../porting-registry';
import reference from '../../reference/ant-design-picker-tag-producer-reference.json';

type Producer<DateType extends object = Dayjs> = Extract<
  NonNullable<DatePickerMultipleProps<DateType>['tagRender']>, { render: unknown; }
>;
const values = reference.dates.map(date => dayjs(date));
const marker = createRawSnippet(() => ({ render: () => '<b data-produced-picker-tag>Tag</b>' }));

/** Uses the same public picker and format as the stored React case. */
function renderPicker(profile: typeof reference.profiles[number], tagRender: Producer) {
  const { id, maxTagCount, disabled, format } = profile;
  if (id === 'single') {
    return render(DatePicker, { props: { defaultValue: values[0], tagRender } });
  }

  const limit = typeof maxTagCount === 'number' ? maxTagCount
    : maxTagCount === 'responsive' ? 'responsive' : undefined;
  const props = {
    multiple: true, defaultValue: values, disabled, format, maxTagCount: limit, tagRender
  } satisfies DatePickerMultipleProps;
  switch (id) {
    case 'month': return render(MonthPicker<true>, { props });
    case 'root-time': return render(DatePicker<true>, { props: { ...props, picker: 'time' } });
    case 'child-time': return render(DatePickerTimePicker<true>, { props });
    case 'time': return render(TimePicker<true>, { props });
    default: return render(DatePicker<true>, { props });
  }
}

describe('Value-producing tags in the built pickers', () => {
  it.each(reference.server)('matches the render calls and overflow summary for $id', expected => {
    const profile = reference.profiles.find(item => item.id === expected.id);
    if (!profile) {
      throw new Error('Missing a captured picker profile');
    }
    const calls: typeof expected.calls = [];
    const tagRender: Producer = {
      /** Records the callback fields and returns nested content without a native remove button. */
      render(info) {
        calls.push({
          keys: Object.keys(info), label: info.label, index: values.indexOf(info.value),
          disabled: info.disabled, closable: info.closable, closeType: typeof info.onClose
        });
        return profile.blank ? false : [marker, [false, 0]];
      }
    };

    const { body } = renderPicker(profile, tagRender);
    const markup = body.replace(/<!--.*?-->/g, '');
    const summary = />(\+ \d+ \.\.\.)<\/span>/.exec(markup)?.[1] ?? null;

    expect(calls).toEqual(expected.calls);
    expect(summary).toBe(expected.summary);
    expect(markup.match(/<b data-produced-picker-tag>Tag<\/b>0/g) ?? []).toHaveLength(expected.markers);
    expect(markup).not.toMatch(/\stagRender=/i);
    if (profile.blank) {
      expect(markup).not.toContain('data-picker-tag-remove');
      expect(markup).toContain('value="2025-01-03,2025-02-19"');
    }
  });

  it('keeps the selected adapter object and the typed Snippet across generated date and time pickers', () => {
    type RenderProp = NonNullable<DatePickerMultipleProps<OpaquePickerDate>['tagRender']>;
    type Original = Snippet<[DatePickerTagContext<OpaquePickerDate>]>;
    expectTypeOf<Extract<RenderProp, Original>>().toEqualTypeOf<Original>();
    expectTypeOf<TimePickerMultipleProps<OpaquePickerDate>['tagRender']>()
      .toEqualTypeOf<DatePickerMultipleProps<OpaquePickerDate>['tagRender']>();
    expectTypeOf<Parameters<Producer<OpaquePickerDate>['render']>[0]['value']>().toEqualTypeOf<OpaquePickerDate>();
    const Picker = generatePicker(opaquePickerAdapter);
    const initial = reference.dates.map(date => opaqueDate(date + 'Z'));
    const calls: DatePickerTagContext<OpaquePickerDate>[] = [];
    const tagRender: Producer<OpaquePickerDate> = {
      /** Saves the adapter value before returning the formatted string as content. */
      render(info) {
        calls.push(info);
        return info.label;
      }
    };
    const props = { multiple: true as const, defaultValue: initial, maxTagCount: 1, tagRender };

    const { body: date } = render(Picker<true>, { props: { ...props, format: 'YYYY/MM/DD' } });
    const { body: time } = render(Picker.TimePicker<true>, { props: { ...props, format: 'HH:mm' } });

    expect(calls.map(info => info.label)).toEqual(['2025/01/03', '08:15']);
    for (const info of calls) expect(info.value).toBe(initial[0]);
    expect(date).toContain('>2025/01/03');
    expect(time).toContain('>08:15');
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version, revision: registry.upstream.revision, repeat: 2,
      archives: expect.arrayContaining([expect.objectContaining({ sha256: registry.upstream.archiveSha256 })])
    });
  });
});
