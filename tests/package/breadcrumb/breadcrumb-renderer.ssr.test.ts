import { Breadcrumb, type BreadcrumbItem } from '@woodger/antd';
import { render } from 'svelte/server';
import { expect, it } from 'vitest';
import {
  breadcrumbRendererItems, breadcrumbRendererParams
} from '../../browser/breadcrumb/breadcrumb-renderer-driver';
import source from '../../reference/ant-design-breadcrumb-renderer-reference.json';

/** Counts trail rows without including hidden commands from the Dropdown SSR shell. */
function countTrailRows(body: string) {
  return [
    body.match(/<li\b[^>]*class="ant-breadcrumb-item\b/g)?.length ?? 0,
    body.match(/<li\b[^>]*class="ant-breadcrumb-separator\b/g)?.length ?? 0
  ];
}

it.each(source.ssr.cases)('passes the source route data and preserves row presence with reveal=$reveal',
  sample => {
    const items: readonly BreadcrumbItem[] = breadcrumbRendererItems;
    const params = breadcrumbRendererParams;
    const calls: unknown[] = [];
    const { body } = render(Breadcrumb<typeof params>, { props: {
      items, params,
      itemRender: { render(item, current, routes, paths) {
        calls.push({ key: item.key, params: current, paths: [...paths],
          sameItem: item === items.find(route => route.key === item.key), sameRoutes: routes === items,
          sameParams: current === params });
        switch (item.key) {
          case 0: return 0;
          case 'omitted': return sample.reveal ? ['Recovered ', 0] : undefined;
          case 'menu': return null;
          case 'false': return false;
          case 'empty': return '';
          case 'array': return [];
          case 'last': return sample.reveal ? null : 0;
        }
      } }
    } });

    expect(calls).toEqual(sample.calls);
    expect(countTrailRows(body)).toEqual(countTrailRows(sample.body));
    expect(body).toMatch(/<button type="button"[^>]*data-ant-breadcrumb-overlay/);
    expect(body).toContain('href="#/workspace/archived//project/0/:id/details"');
    expect(body).not.toContain('Omitted page');
  }
);

it('allows a literal path parameter in a custom renderer without computing a default title', () => {
  const params = { '[': 'open' };
  const calls: unknown[][] = [];
  const { body } = render(Breadcrumb<typeof params>, { props: {
    params, items: [{ path: ':[', title: 'Route :[' }],
    itemRender: { render(item, current, _routes, paths) {
      calls.push([item.title, current['['], paths[0]]);
      return 0;
    } }
  } });

  expect(calls).toEqual(source.ssr.literalParameters.calls);
  expect(countTrailRows(body)).toEqual(countTrailRows(source.ssr.literalParameters.body));
  expect(body.replace(/<!--[\s\S]*?-->/g, '')).toMatch(/>0<\/li>/);
});
