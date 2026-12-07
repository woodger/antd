import { render } from 'svelte/server';
import { expect, expectTypeOf, it } from 'vitest';
import type { AutoCompleteGroup, AutoCompleteOption, RenderEmptyContent } from '@woodger/antd';
import OptionContentSearchFixture from '../../browser/fixtures/OptionContentSearchFixture.svelte';

const initialQuery = '0,Desk';
it.each([
  { profile: 'select-field', expectedValue: '' },
  { profile: 'select-label', expectedValue: '' },
  { profile: 'select-tags', expectedValue: initialQuery },
  { profile: 'auto-complete', expectedValue: initialQuery },
  { profile: 'tree-select', expectedValue: initialQuery }
])(
  'renders $profile with rich options and an initial query on the server',
  ({ profile, expectedValue }) => {
    expectTypeOf<AutoCompleteOption['label']>().toEqualTypeOf<RenderEmptyContent>();
    expectTypeOf<AutoCompleteGroup['label']>().toEqualTypeOf<RenderEmptyContent>();
    const { body } = render(OptionContentSearchFixture, { props: { profile, initialQuery } });
    const input = body.match(/<input\b[^>]*\brole="combobox"[^>]*>/s)?.[0];

    expect(input).toBeDefined();
    expect(input).toContain(`value="${expectedValue}"`);
  }
);
