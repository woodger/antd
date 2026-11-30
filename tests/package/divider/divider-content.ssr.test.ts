import { Divider, type DividerProps, type RenderEmptyContent } from '@woodger/antd';
import { render } from 'svelte/server';
import { expect, expectTypeOf, it } from 'vitest';
import Fixture from '../../browser/fixtures/DividerContentFixtures.svelte';

it('renders nested Divider content with two semantic rails during SSR', () => {
  expectTypeOf<readonly RenderEmptyContent[]>().toExtend<DividerProps['children']>();

  const { body } = render(Fixture, { props: { id: 'start-ltr' } });

  expect(body).toContain('ant-divider-with-text-start');
  expect(body).toContain('ant-divider-rail-start');
  expect(body).toContain('ant-divider-rail-end');
  expect(body).toMatch(/<b data-divider-title[^>]*>beta<\/b>/);
});

it('keeps the labeled structure for true without rendering the boolean', () => {
  const { body } = render(Divider, { props: { children: true } });

  expect(body).toContain('ant-divider-inner-text');
  expect(body).not.toContain('>true<');
});
