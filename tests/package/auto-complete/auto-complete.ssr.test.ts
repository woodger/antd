import { render } from 'svelte/server';
import { describe, it, expect, expectTypeOf, vi } from 'vitest';
import { AutoComplete, type AutoCompleteProps } from '@woodger/antd';
import AutoCompleteFixtures from '../../browser/fixtures/AutoCompleteFixtures.svelte';
import AutoCompleteNullableValueFixture from '../../browser/fixtures/AutoCompleteNullableValueFixture.svelte';
import {
  nullableCompletionEditors, nullableCompletionValues, readNullableCompletionMarkup
} from '../../browser/auto-complete/auto-complete-null-value-driver';
import nullableValue from '../../reference/ant-design-auto-complete-null-value-reference.json';

describe('AutoComplete SSR', () => {
  it(
    'renders arbitrary text as native form value and gives controlled empty value priority',
    () => {
      const body = render(
        AutoComplete,
        { props: { value: 'free text', name: 'query', options: [] } }
      ).body;

      expect(body).toContain('value="free text"');
      expect(body).toContain('name="query"');
      expect(body).toContain('role="combobox"');
      expect(render(AutoComplete, { props: { value: '', defaultValue: 'seed' } }).body).not
        .toContain('value="seed"');
    }
  );
  for (const editor of nullableCompletionEditors) {
    it.each(nullableCompletionValues)('renders $id on the server with ' + editor, ({ id, props }) => {
      expectTypeOf<AutoCompleteProps['value']>().toEqualTypeOf<string | null | undefined>();
      expectTypeOf<AutoCompleteProps['defaultValue']>().toEqualTypeOf<string | null | undefined>();

      const { body } = render(AutoCompleteNullableValueFixture, { props: { editor, initial: props } });
      const expected = nullableValue.server.find(sample => sample.id === id && sample.editor === editor);

      expect({ id, ...readNullableCompletionMarkup(body) }).toEqual(expected);
    });
  }

  it('keeps even a default-open popup closed during SSR without timers', () => {
    vi.useFakeTimers();
    try {
      const body = render(AutoComplete, { props: { defaultOpen: true, options: [{ value: 'a' }] } }).body;
      expect(body).toContain('aria-expanded="false"');
      expect(body).not.toContain('role="listbox"');
      expect(vi.getTimerCount()).toBe(0);
    } finally { vi.useRealTimers(); }
  });
  it('renders a custom native textarea without changing its rows or class', () => {
    const body = render(AutoCompleteFixtures).body;

    expect(body).toContain('rows="3"');
    expect(body).toContain('custom-completion');
    expect(body).toContain('value="seed"');
  });
});
