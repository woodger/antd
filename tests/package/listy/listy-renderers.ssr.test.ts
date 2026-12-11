import { render } from 'svelte/server';
import { expect, it } from 'vitest';
import { Listy, type ListyProps } from '@woodger/antd';
import {
  listyRendererRows, type ListyRendererGroup, type ListyRendererRow
} from '../../browser/listy/listy-renderers-driver';

const RendererListy = Listy<ListyRendererRow, ListyRendererGroup>;

it.each([false, true])('computes rows and group headers during SSR with virtual=%s', virtual => {
  const items = listyRendererRows(false);
  const rows: [id: number, index: number, original: boolean][] = [];
  const groups: [key: ListyRendererGroup, ids: number[], original: boolean][] = [];
  const props: ListyProps<ListyRendererRow, ListyRendererGroup> = {
    items,
    rowKey: 'id',
    group: {
      key: item => item.team,
      title: {
        render(key, members) {
          groups.push([key, members.map(item => item.id), members.every(item => items.includes(item))]);
          return key === 0 ? 'Group zero' : key || 'Empty-key group';
        }
      }
    },
    itemRender: {
      render(item, index) {
        rows.push([item.id, index, items[index] === item]);
        return item.id === 0 ? [0, [' | 2 < 3', false, null]] : item.label;
      }
    },
    sticky: true,
    virtual,
    height: 160
  };

  const { body } = render(RendererListy, { props });
  const content = body.replace(/<!--[\s\S]*?-->/g, '');

  expect(content).toContain('0 | 2 &lt; 3');
  expect(rows[0]).toEqual([0, 0, true]);
  expect(groups[0]).toEqual([0, [0, 3, 6, 9, 12, 15], true]);
  expect(rows.every(([id, index, original]) => id === index && original)).toBe(true);
  expect(content).not.toContain('group-header-fixed');
  if (virtual) {
    expect(rows.length).toBeLessThan(items.length);
    expect(rows).not.toContainEqual([16, 16, true]);
    expect(groups).toHaveLength(1);
  }
  else {
    expect(rows).toHaveLength(items.length);
    expect(groups).toEqual([
      [0, [0, 3, 6, 9, 12, 15], true],
      ['', [1, 4, 7, 10, 13, 16], true],
      ['last', [2, 5, 8, 11, 14, 17], true]
    ]);
  }
});
