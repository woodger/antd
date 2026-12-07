import { createRawSnippet, type Snippet } from 'svelte';
import { render } from 'svelte/server';
import { describe, expect, expectTypeOf, it } from 'vitest';
import {
  Masonry, type MasonryItemRenderer, type MasonryKey, type MasonryProps, type MasonryRenderInfo
} from '@woodger/antd';
import MasonryFixtures from '../../browser/fixtures/MasonryFixtures.svelte';
import {
  masonryRendererWideKey, readMasonryRendererMarkup
} from '../../browser/masonry/masonry-item-render-driver';
import reference from '../../reference/ant-design-masonry-item-render-reference.json';

expectTypeOf<MasonryKey>().toEqualTypeOf<string | number | bigint>();
expectTypeOf<MasonryProps<string>['itemRender']>()
  .toEqualTypeOf<Snippet<[MasonryRenderInfo<string>]> | MasonryItemRenderer<string> | undefined>();

describe('Masonry package SSR', () => {
  it('keeps the pinned empty server root and does not invoke item snippets or layout callbacks', () => {
    const events: string[] = [];
    const cell = createRawSnippet(() => {
      events.push('cell content');

      return { render: () => '<p>Unused cell snippet</p>' };
    });
    const props: MasonryProps<{ title: string }> = {
      children: createRawSnippet(() => {
        events.push('children');

        return { render: () => '<p>Unused root children</p>' };
      }),
      items: [
        { key: 'a', data: { title: 'Only after mount' } },
        { key: 'b', data: { title: 'Composed cell' }, children: ['Composed cell', [0, cell]] }
      ],
      itemRender: createRawSnippet(() => {
        events.push('render');

        return { render: () => '<p>Only after mount</p>' };
      }),
      onLayoutChange: () => events.push('layout')
    };

    const body = render(Masonry<{ title: string }>, { props }).body;

    expect(body).toContain('height:0px');
    expect(body).not.toContain('Only after mount');
    expect(body).not.toContain('ant-masonry-item');
    expect(body).not.toContain('Unused root children');
    expect(body).not.toContain('Composed cell');
    expect(body).not.toContain('Unused cell snippet');
    expect(events).toEqual([]);
  });

  it('renders inherited config with resolved SSR columns in the owned fixture', () => {
    const body = render(MasonryFixtures).body;

    expect(body).toContain('id="masonry-fixture"');
    expect(body).toContain('masonry-context context-columns-3 local-columns-3');
    expect(body).toContain('height:0px;border-radius:4px;outline-offset:6px');
    expect(body).not.toContain('aria-label="Masonry draft a"');
  });

  it('matches the empty React root when cells use a value-producing renderer', () => {
    const calls: string[] = [];
    const { body } = render(Masonry<string>, { props: {
      items: [{ key: masonryRendererWideKey, data: 'Computed item content', children: null }],
      itemRender: { render(info) {
        calls.push('render');
        return info.data;
      } },
      onLayoutChange: () => calls.push('layout')
    } });

    expect({ calls, view: readMasonryRendererMarkup(body) }).toEqual(reference.ssr);
  });
});
