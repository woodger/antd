import type { TreeEventNode, TreeSelectNodeIcon, TreeSelectProps, TreeSelectSwitcherIcon } from '@woodger/antd';
import { render } from 'svelte/server';
import { expect, expectTypeOf, it } from 'vitest';
import Fixture from '../../browser/fixtures/TreeSelectGraphicsFixture.svelte';
import registry from '../../porting-registry';
import reference from '../../reference/ant-design-tree-select-graphics-reference.json' with { type: 'json' };

/** Reads the initial graphics while the server popup is still hidden. */
function renderRows(body: string) {
  const rows = body.matchAll(/data-graphics-row="([^"]+)"([\s\S]*?)(?=data-graphics-row="|$)/g);
  return Array.from(rows, ([, key, html]) => {
    const switcher = html.match(/<(button|span)\b([^>]*\bdata-ant-tree-switcher\b[^>]*)>([\s\S]*?)<\/\1>/);
    const icon = html.match(/<span\b([^>]*class="[^"]*-tree-iconEle[^"]*"[^>]*)>([\s\S]*?)<\/span>/);

    return {
      key,
      switcher: switcher ? {
        text: text(switcher[3]),
        svg: /<svg\b/.test(switcher[3]),
        leaf: switcher[2].includes('-switcher-noop'),
        loading: switcher[3].includes('-switcher-loading-icon')
      } : null,
      icon: icon ? { text: text(icon[2]), custom: icon[1].includes('-icon__customize') } : null
    };
  });
}

/** Removes HTML and Svelte markers while retaining the rendered glyph text. */
function text(html: string) {
  return html.replace(/<!--[\s\S]*?-->|<[^>]*>/g, '').trim();
}

it('exposes the producer with typed per-node data in the public package', () => {
  interface Row { value: string; caption: string; }
  type Producer = Extract<TreeSelectNodeIcon<Row>, { render: unknown; }>;

  expectTypeOf<Parameters<Producer['render']>[0]>().toEqualTypeOf<TreeEventNode<Row>>();
  expectTypeOf<TreeSelectProps['switcherIcon']>().toEqualTypeOf<TreeSelectSwitcherIcon>();
  expect(reference.reference).toMatchObject({
    version: registry.upstream.version,
    revision: registry.upstream.revision
  });
});

it.each(reference.cases)('renders the initial row graphics for $profile during SSR', source => {
  const { body } = render(Fixture, { props: { profile: source.profile } });

  expect(renderRows(body)).toEqual(source.rows);
  expect(body.match(/<output data-graphics-events="">([^<]*)<\/output>/)?.[1]).toBe('[]');
});
