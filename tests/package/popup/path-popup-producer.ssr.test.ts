import { Cascader, TreeSelect, type CascaderProps, type SelectPopupRender, type TreeSelectProps } from '@woodger/antd';
import type { Snippet } from 'svelte';
import { render } from 'svelte/server';
import { describe, expect, expectTypeOf, it } from 'vitest';

const choices = [{ value: 'alpha', label: 'Alpha' }];
const treeData = [{ value: 'alpha', title: 'Alpha' }];
const cases = [
  { family: 'cascader', open: false }, { family: 'cascader', open: true },
  { family: 'tree-select', open: false }, { family: 'tree-select', open: true }
] as const;

describe('Path popup value producers through the public package', () => {
  it.each(cases)('calls the $family producer on the server with open=$open', ({ family, open }) => {
    const calls: boolean[] = [];
    const popupRender = {
      /** Records the callable menu without mounting it. */
      render(origin: Snippet) {
        calls.push(typeof origin === 'function');
        return ['Produced on server ', [false, 0]] as const;
      }
    };
    const { body } = family === 'cascader'
      ? render(Cascader, { props: { open, options: choices, popupRender } })
      : render(TreeSelect, { props: { open, treeData, popupRender } });
    const markup = body.replace(/<!--.*?-->/g, '');

    expect(calls).toEqual([true]);
    expect(markup.includes('Produced on server 0')).toBe(open);
    expect(markup.includes('popover="manual"')).toBe(open);
  });

  it('lets an initially open Cascader producer return the original server menu', () => {
    type Popup = Snippet<[Snippet]> | { render: SelectPopupRender; } | undefined;
    expectTypeOf<CascaderProps['popupRender']>().toEqualTypeOf<Popup>();
    expectTypeOf<TreeSelectProps['popupRender']>().toEqualTypeOf<Popup>();
    const { body } = render(Cascader, { props: {
      defaultOpen: true, options: choices, popupRender: { render: origin => origin }
    } });

    expect(body).toContain('role="menuitemcheckbox"');
    expect(body).toContain('Alpha');
  });
});
