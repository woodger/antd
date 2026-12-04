import type {
  MenuExpandIcon, MenuExpandIconInfo, MenuItemIcon, MenuItemIconInfo, RenderEmptyContent
} from '@woodger/antd';
import { expect, expectTypeOf, it } from 'vitest';
import { renderMenuIcons } from '../../browser/fixtures/menu-icon-render.server';
import { menuIconProfiles } from '../../browser/menu/menu-icon-render-driver';

it('accepts value-producing renderers and applies their scope to server-rendered icons', () => {
  expectTypeOf<{ render: (info: MenuExpandIconInfo) => RenderEmptyContent }>()
    .toExtend<MenuExpandIcon>();
  expectTypeOf<{ render: (info: MenuItemIconInfo) => RenderEmptyContent }>()
    .toExtend<MenuItemIcon>();

  const { body } = renderMenuIcons(menuIconProfiles[0], 'branch');
  const markup = body.replace(/<!--.*?-->/g, '');

  expect(markup).toMatch(/<b data-rendered-menu-icon="expand">\+<\/b>branch:outer:active:0/);
  expect(markup).toMatch(/<b data-rendered-menu-icon="expand">\+<\/b>branch:inner:idle:0/);
  expect(markup).toMatch(/<b data-rendered-menu-icon="expand">\+<\/b>provider:sibling:idle:0/);
  expect(markup).toMatch(/<em data-rendered-menu-icon="item">\*<\/em>leaf:leaf:active:0/);
  expect(markup).toMatch(/<em data-rendered-menu-icon="item">\*<\/em>branch:42:idle:0/);
});

it('renders numeric zero without falling back to the default expand arrow', () => {
  const { body } = renderMenuIcons(menuIconProfiles[0], 'zero');
  const markup = body.replace(/<!--.*?-->/g, '');

  expect(markup).toMatch(/Outer<\/span>\s*0\s*<\/button>/);
  expect(markup).toMatch(/Leaf<\/span>\s*0\s*<\/li>/);
  expect(markup).not.toContain('class="ant-menu-submenu-arrow"');
});
