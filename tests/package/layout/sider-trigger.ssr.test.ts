import { createRawSnippet, type ComponentProps } from 'svelte';
import { render } from 'svelte/server';
import { expect, expectTypeOf, it } from 'vitest';
import { LayoutSider, type RenderEmptyContent } from '@woodger/antd';
import registry from '../../porting-registry';
import reference from '../../reference/ant-design-sider-trigger.json';

it('pins the two Sider render passes and exposes composed trigger content', () => {
  expect(reference.reference).toMatchObject({
    version: registry.upstream.version,
    revision: registry.upstream.revision,
    archiveSha256: registry.upstream.archiveSha256,
    repeat: 2
  });
  expectTypeOf<ComponentProps<typeof LayoutSider>['trigger']>().toEqualTypeOf<RenderEmptyContent>();
});

const label = createRawSnippet(() => ({
  render: () => '<strong data-label="yes">details</strong>'
}));
const cases = [
  { name: 'omitted', value: undefined },
  { name: 'hidden', value: null },
  { name: 'zero', value: 0 },
  { name: 'empty', value: '' },
  { name: 'false', value: false },
  { name: 'true', value: true },
  { name: 'emptyList', value: [] },
  { name: 'text', value: 'Custom label' },
  { name: 'nested', value: ['More ', [label, false, null, 0]] }
] as const satisfies readonly {
  name: keyof typeof reference.results[0];
  value: RenderEmptyContent;
}[];

for (const collapsedWidth of [80, 0] as const) {
  it.each(cases)(`matches the React $name trigger at collapsedWidth=${collapsedWidth}`,
    ({ name, value }) => {
      const expected = reference.results[collapsedWidth][name];
      const props = { id: 'workspace-sider', collapsible: true, collapsedWidth };
      const args = name === 'omitted' ? props : { ...props, trigger: value };
      const { body } = render(LayoutSider, { props: args });
      const button = body.match(/<button\b[^>]*>([\s\S]*?)<\/button>/);

      if (expected === null) {
        expect(button).toBeNull();
        return;
      }

      const content = button?.[1].replace(/<!--[\s\S]*?-->/g, '').trim();
      const icon = content?.match(/data-icon="([^"]+)"/)?.[1] ?? null;
      expect(button?.[0]).toContain('aria-expanded="true"');
      expect(icon).toBe(expected.icon);
      if (expected.content !== null) {
        expect(content).toBe(expected.content);
      }
    });
}
