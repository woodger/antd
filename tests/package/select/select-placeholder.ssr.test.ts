import { render } from 'svelte/server';
import { expect, expectTypeOf, it } from 'vitest';
import type { AutoCompleteProps, RenderEmptyContent, SelectProps } from '@woodger/antd';
import Fixture from '../../browser/fixtures/SelectPlaceholderFixture.svelte';
import { expectedNativePlaceholder } from '../../browser/select-placeholder-metrics';
import reference from '../../reference/ant-design-select-placeholder.json';

const hintPattern = /<div\b[^>]*class="[^"]*\bant-select-placeholder\b[^"]*"[^>]*>(.*?)<\/div>/s;

for (const { profile, initial, inputPlaceholder } of reference.cases) {
  it(`renders the React placeholder content on the server for ${profile.id}`, () => {
    expectTypeOf<SelectProps<string>['placeholder']>().toEqualTypeOf<RenderEmptyContent>();
    expectTypeOf<AutoCompleteProps['placeholder']>().toEqualTypeOf<RenderEmptyContent>();
    const { body } = render(Fixture, { props: { profile } });
    const match = hintPattern.exec(body);

    const hint = match?.[1] ?? null;
    const text = hint?.replace(/<!--[\s\S]*?-->|<[^>]+>/g, '') ?? null;
    expect(text).toBe(initial?.text ?? null);
    if (initial?.marker) {
      expect(hint).toContain('<em data-placeholder-marker="">Choice</em>');
    }

    const actual = /<input\b[^>]*\splaceholder="([^"]*)"/.exec(body)?.[1] ?? null;
    expect(actual).toBe(expectedNativePlaceholder(profile.content, initial, inputPlaceholder));
  });
}
