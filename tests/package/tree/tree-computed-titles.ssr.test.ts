import type {
  DirectoryTreeProps, RenderEmptyContent, TreeProps, TreeSelectLabel, TreeSelectProps,
  TreeSelectValue, TreeTitleRender, TreeTitleRenderer
} from '@woodger/antd';
import { DirectoryTree, TreeSelect } from '@woodger/antd';
import { createRawSnippet, type Snippet } from 'svelte';
import { render } from 'svelte/server';
import { expect, expectTypeOf, it } from 'vitest';
import Fixture from '../../browser/fixtures/TreeComputedTitlesFixture.svelte';
import {
  computedTitleProfiles, readComputedTitleMarkup
} from '../../browser/tree/tree-computed-titles-data';
import reference from '../../reference/ant-design-tree-computed-title-reference.json';

it('publishes the two title renderer forms across Tree, DirectoryTree and TreeSelect', () => {
  type Entry = { code: number; payload: { rank: number; }; };
  expectTypeOf<TreeTitleRender<Entry>>().toEqualTypeOf<Snippet<[Entry]> | TreeTitleRenderer<Entry>>();
  expectTypeOf<TreeProps<Entry>['titleRender']>().toEqualTypeOf<TreeTitleRender<Entry> | undefined>();
  expectTypeOf<DirectoryTreeProps<Entry>['titleRender']>()
    .toEqualTypeOf<TreeTitleRender<Entry> | undefined>();
  expectTypeOf<TreeSelectProps<TreeSelectValue, Entry>['treeTitleRender']>()
    .toEqualTypeOf<TreeTitleRender<Entry> | undefined>();
  expectTypeOf<TreeTitleRenderer<Entry>['render']>()
    .toEqualTypeOf<(node: Entry) => RenderEmptyContent>();

  const treeData = [{ code: 0, payload: { rank: 7 } }];
  const { body } = render(DirectoryTree<Entry>, { props: {
    treeData,
    fieldNames: { key: 'code' },
    titleRender: { render: node => `Rank ${node.payload.rank}` }
  } });

  expect(readComputedTitleMarkup(body, 'tree').titles).toEqual(['Rank 7']);
});

it.each(computedTitleProfiles)('matches computed title and summary markup in %s on SSR', profile => {
  const sample = reference.server.find(entry => entry.profile === profile);
  expect(sample).toBeDefined();

  const { body } = render(Fixture, { props: { profile } });
  expect(readComputedTitleMarkup(body, profile)).toEqual(sample?.view);
});

it('passes the computed data to custom tag renderers before rendering its content', () => {
  const glyph = createRawSnippet(() => ({ render: () => '<b data-title-glyph>Glyph</b>' }));
  const title = ['Rich', [false, 0, glyph]] as const;
  const seen: TreeSelectLabel[] = [];

  const { body } = render(TreeSelect, { props: {
    treeData: [{ value: 0, title: 'Raw' }],
    multiple: true,
    defaultValue: [0],
    treeTitleRender: { render: () => title },
    tagRender: {
      render(info) {
        if (!info.isMaxTag) {
          seen.push(info.label);
        }
        return info.label;
      }
    }
  } });

  expect(seen).toEqual([title]);
  expect(body).toContain('data-title-glyph');
});
