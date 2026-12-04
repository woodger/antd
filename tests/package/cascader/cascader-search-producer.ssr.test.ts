import { Cascader, type CascaderProps } from '@woodger/antd';
import { render } from 'svelte/server';
import { expect, expectTypeOf, it } from 'vitest';

type Place = { code: number | string; name: string; branches?: readonly Place[]; };
const fields = { label: 'name', value: 'code', children: 'branches' } as const;
const options: readonly Place[] = [
  { code: 0, name: 'Region', branches: [
    { code: 'a', name: 'Alpha' }, { code: 'b', name: 'Beta' }, { code: 'c', name: 'Gamma' }
  ] }
];

it.each([false, true])('produces closed search matches before the optional sort (%s)', sorted => {
  const calls: string[] = [];
  const inspected: unknown[][] = [];
  const props: CascaderProps<Place, false, 'code'> = {
    open: false, options, fieldNames: fields, prefixCls: 'region',
    showSearch: {
      searchValue: 'a', limit: 1,
      filter(query, path, fieldNames) {
        calls.push('filter ' + path.at(-1)?.code);
        expect(query).toBe('a');
        expect(fieldNames).toEqual({ label: 'name' });
        return true;
      },
      render: {
        render(query, path, prefix, fieldNames) {
          expectTypeOf(query).toEqualTypeOf<string>();
          expectTypeOf(path).toEqualTypeOf<Place[]>();
          expectTypeOf(prefix).toEqualTypeOf<string>();
          expectTypeOf(fieldNames.key).toEqualTypeOf<string>();

          const leaf = path.at(-1);
          calls.push('render ' + leaf?.code);
          inspected.push([query, prefix, fieldNames, path[0] === options[0]]);
          return 0;
        }
      },
      sort: sorted ? (first, second) => {
        calls.push('sort');
        return String(second.at(-1)?.code).localeCompare(String(first.at(-1)?.code));
      } : undefined
    }
  };

  const { body } = render(Cascader<Place, false, 'code'>, { props });

  const order = sorted ? ['filter a', 'render a', 'filter b', 'render b', 'filter c', 'render c']
    : ['filter a', 'render a'];
  expect(calls.slice(0, order.length)).toEqual(order);
  const comparisons = calls.slice(order.length);
  expect(comparisons.length > 0).toBe(sorted);
  expect(comparisons.every(call => call === 'sort')).toBe(true);
  const renderFields = { ...fields, key: 'code' };
  expect(inspected).toEqual(Array.from({ length: sorted ? 3 : 1 },
    () => ['a', 'region', renderFields, true]));
  expect(body).not.toContain('region-menu-item-content');
});

it('passes the produced search title through an empty option renderer in the open server popup', () => {
  const paths: unknown[][] = [];
  const { body } = render(Cascader<Place, false, 'code'>, { props: {
    open: true, options, fieldNames: fields,
    showSearch: {
      searchValue: 'Beta',
      render: { render: (_, path) => 'Matched ' + path.at(-1)?.name }
    },
    optionRender: {
      render(option, info) {
        paths.push([option === options[0].branches?.[1], info.path.map(item => item.code), info.searchValue]);
        return undefined;
      }
    }
  } });
  const markup = body.replace(/<!--.*?-->/g, '');

  expect(paths).toEqual([[true, [0, 'b'], 'Beta']]);
  expect(markup).toContain('title="Matched Beta"');
  expect(markup).toMatch(/class="ant-cascader-menu-item-content[^"]*"><\/span>/);
});

it('keeps a search result whose producer returns undefined', () => {
  const { body } = render(Cascader<Place, false, 'code'>, { props: {
    open: true, options, fieldNames: fields,
    showSearch: { searchValue: 'Alpha', render: { render: () => undefined } }
  } });
  const markup = body.replace(/<!--.*?-->/g, '');

  expect(markup).toContain('data-path-key="0__RC_CASCADER_SPLIT__a"');
  expect(markup).toMatch(/class="ant-cascader-menu-item-content[^"]*"><\/span>/);
  expect(markup).not.toContain('title="Alpha"');
});
