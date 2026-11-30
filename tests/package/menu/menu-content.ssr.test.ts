import type { MenuItem, MenuItemIcon, MenuProps, RenderEmptyContent } from '@woodger/antd';
import { render } from 'svelte/server';
import { expect, expectTypeOf, it } from 'vitest';
import Fixture from '../../browser/fixtures/MenuContentFixtures.svelte';

it('renders authored Menu icons, extras and collapse content through package SSR', () => {
  expectTypeOf<MenuItem['icon']>().toEqualTypeOf<RenderEmptyContent>();
  expectTypeOf<readonly RenderEmptyContent[]>().toExtend<MenuItem['extra']>();
  expectTypeOf<readonly RenderEmptyContent[]>().toExtend<MenuItem['title']>();
  expectTypeOf<readonly RenderEmptyContent[]>().toExtend<MenuItemIcon>();
  expectTypeOf<readonly RenderEmptyContent[]>().toExtend<MenuProps['overflowedIndicator']>();

  const { body } = render(Fixture, { props: { direction: 'ltr' } });
  const markup = body.replace(/<!--.*?-->/g, '');

  expect(markup).toContain('Icon <em data-menu-leading="">First</em> 0<span');
  expect(markup).toContain('Extra <b>First</b> 0</span>');
  expect(markup).toContain('Tail 0</li>');
  expect(markup).toContain('Child tail 0</li>');
  expect(markup).toContain('Hint First 0');
  expect(markup).toContain('More First 0');
});
