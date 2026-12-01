import { Tabs, type RenderEmptyContent, type TabsContent, type TabsItem } from '@woodger/antd';
import { render } from 'svelte/server';
import { expect, expectTypeOf, it } from 'vitest';
import Fixture from '../../browser/fixtures/TabsContentFixtures.svelte';

it('renders structured headers, edit controls, side content, and the selected panel', () => {
  expectTypeOf<readonly RenderEmptyContent[]>().toExtend<TabsContent>();
  expectTypeOf<readonly RenderEmptyContent[]>().toExtend<TabsItem['children']>();
  expectTypeOf<readonly RenderEmptyContent[]>().toExtend<TabsItem['icon']>();

  const { body } = render(Fixture, { props: { id: 'wide-ltr' } });

  expect(body).toMatch(/<b data-probe-alpha[^>]*>Plan<\/b>/);
  expect(body).toContain('<i>◆</i>');
  expect(body).toMatch(/<button[^>]*data-probe-left[^>]*>Start<\/button>/);
  expect(body).toContain('aria-label="Panel draft"');
  expect(body).toContain('<i>×</i>');
  expect(body).toContain('<b>+</b>');
});

it('renders zero icons without an icon wrapper and ignores a bare array of header tools', () => {
  const result = render(Tabs, {
    props: {
      items: [{ key: 'zero', label: 0, icon: 0, children: 0 }],
      tabBarExtraContent: ['Detached ', [0]]
    }
  });
  const body = result.body.replace(/<!--.*?-->/g, '');

  expect(body).not.toContain('-tab-icon');
  expect(body).not.toContain('-extra-content');
  expect(body).toMatch(/>0<span[^>]*-tab-label[^>]*>0<\/span>/);
  expect(body).toMatch(/-content-inner[^>]*>0<\/div>/);
});
