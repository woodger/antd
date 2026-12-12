import { describe, expect, it } from 'vitest';
import { Menu, type MenuProps } from '@woodger/antd';
import { render } from 'svelte/server';
import MenuConfigFixtures from '../../browser/fixtures/MenuConfigFixtures.svelte';

describe('packaged Menu semantic config', () => {
  it('exposes omitted mode and selectable to both semantic callbacks before defaults', () => {
    const calls: MenuProps[] = [];
    const { body } = render(Menu, {
      props: {
        items: [{ key: 'docs', label: 'Docs' }],
        classNames({ props }) {
          calls.push(props);
          return { root: Object.hasOwn(props, 'mode') ? 'menu-mode' : 'missing-mode' };
        },
        styles({ props }) {
          calls.push(props);
          return { root: { opacity: Object.hasOwn(props, 'selectable') ? 0.8 : 1 } };
        }
      }
    });

    expect(calls).toHaveLength(2);
    expect(calls[1]).toBe(calls[0]);
    expect(calls[0]).toHaveProperty('mode', undefined);
    expect(calls[0]).toHaveProperty('selectable', undefined);
    expect(calls[0]).toHaveProperty('inlineCollapsed', undefined);
    expect(calls[0].theme).toBe('light');
    expect(body).toContain('menu-mode');
    expect(body).toContain('opacity:0.8');
  });

  it('renders provider and local slots, a custom expand icon and hidden submenu markup', () => {
    const { body } = render(MenuConfigFixtures, { props: { kind: 'vertical' } });

    expect(body).toContain('provider-menu local-menu local-root p-root l-root');
    expect(body).toContain('background-color:#223344');
    expect(body).toContain('color:#666666');
    expect(body).toContain('p-title l-title');
    expect(body).toContain('p-nested-item l-nested-item');
    expect(body).toContain('class="provider-expand">+');
    expect(body).toContain('item-nested');
    expect(body).toContain('popover="manual" hidden');
    expect(body).toContain('background-color:#556677;z-index:3023');
    expect(body).not.toContain('classname=');
    expect(body).not.toContain('expandicon=');
  });
});
