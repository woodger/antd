import type { LayoutProps, LayoutSectionProps } from '@woodger/antd';
import { render } from 'svelte/server';
import { expect, expectTypeOf, it } from 'vitest';
import Fixture from '../../browser/fixtures/LayoutSuffixFixture.svelte';
import reference from '../../reference/ant-design-layout-suffix-reference.json';
import registry from '../../porting-registry';

it('exposes the current section suffix on the public Layout types', () => {
  expectTypeOf<LayoutSectionProps['suffixCls']>().toEqualTypeOf<string | undefined>();
  expectTypeOf<LayoutProps['suffixCls']>().toEqualTypeOf<string | undefined>();
  expect(reference.reference).toMatchObject({
    version: registry.upstream.version, revision: registry.upstream.revision,
    archiveSha256: registry.upstream.archiveSha256
  });
});

for (const { profile, ssr } of reference.cases) {
  it(`renders the source Layout tags and public classes for ${profile.id}`, () => {
    const { body } = render(Fixture, { props: { initial: profile.id } });
    const scope = `${profile.provider ?? 'ant'}-layout`;
    for (const [part, expected] of Object.entries(ssr)) {
      const openingTag = new RegExp(`<${expected.tag}\\b[^>]*\\bid="layout-suffix-${part}"[^>]*>`);
      const tag = body.match(openingTag)?.[0];
      expect(tag, part).toBeDefined();
      const className = tag?.match(/\bclass="([^"]*)"/)?.[1] ?? '';
      const classes = className.split(/\s+/).filter(name => name === scope || name === profile.prefix
        || name.startsWith(`${scope}-`) && name !== `${scope}-css-var`);

      expect(classes, part).toEqual(expected.classes);
      expect(tag, part).not.toMatch(/\ssuffixcls=/i);
    }
  });
}
