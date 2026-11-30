import { Menu, type MenuExpandIcon, type MenuExpandIconInfo, type RenderEmptyContent }
  from '@woodger/antd';
import type { Snippet } from 'svelte';
import { render } from 'svelte/server';
import { expect, expectTypeOf, it } from 'vitest';
import Fixture from '../../browser/fixtures/MenuExpandContentFixtures.svelte';

it('renders a branch expand icon for the branch and its descendants', () => {
  expectTypeOf<readonly RenderEmptyContent[]>().toExtend<MenuExpandIcon>();
  expectTypeOf<Snippet<[MenuExpandIconInfo]>>().toExtend<MenuExpandIcon>();

  const { body } = render(Fixture, { props: { id: 'branch' } });
  const markup = body.replace(/<!--.*?-->/g, '');

  expect(markup.match(/<b data-expand-owner="branch">First<\/b> 0/g)).toHaveLength(2);
  expect(markup).toContain('<b data-expand-owner="local"> local closed</b>');
});

it('keeps a branch null local while a descendant uses the root icon', () => {
  const { body } = render(Menu, {
    props: {
      mode: 'inline', defaultOpenKeys: ['outer'], expandIcon: ['Expand ', [false, 0]],
      items: [{
        key: 'outer', label: 'Outer', expandIcon: null,
        children: [{ key: 'inner', label: 'Inner', children: [{ key: 'leaf' }] }]
      }]
    }
  });
  const markup = body.replace(/<!--.*?-->/g, '');

  expect(markup.match(/Expand 0/g)).toHaveLength(1);
  expect(markup).toMatch(/Inner<\/span>\s*Expand 0/);
});
