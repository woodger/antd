import { render } from 'svelte/server';
import { expect, expectTypeOf, it } from 'vitest';
import type { RenderEmptyContent, SelectProps } from '@woodger/antd';
import Fixture from '../../browser/fixtures/SelectPlaceholderFixture.svelte';
import reference from '../../reference/ant-design-select-placeholder.json';

const hintPattern = /<div\b[^>]*class="[^"]*\bant-select-placeholder\b[^"]*"[^>]*>(.*?)<\/div>/s;

for (const { profile, initial } of reference.cases) {
  it(`renders the React placeholder content on the server for ${profile.id}`, () => {
    expectTypeOf<SelectProps<string>['placeholder']>().toEqualTypeOf<RenderEmptyContent>();
    const { body } = render(Fixture, { props: { profile } });
    const match = hintPattern.exec(body);
    expect(match).not.toBeNull();
    const hint = match?.[1] ?? '';

    expect(hint.replace(/<!--[\s\S]*?-->|<[^>]+>/g, '')).toBe(initial.text);
    if (initial.marker) {
      expect(hint).toContain('<em data-placeholder-marker="">Choice</em>');
      expect(body).not.toMatch(/<input\b[^>]*placeholder=/);
    }
    else {
      expect(body).toContain(`placeholder="${initial.text}"`);
    }
  });
}
