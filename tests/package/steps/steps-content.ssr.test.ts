import { render } from 'svelte/server';
import { expect, expectTypeOf, it } from 'vitest';
import type { RenderEmptyContent, StepsDataItem, StepsItem, TimelineItem } from '@woodger/antd';
import StepsContentCase from '../../browser/fixtures/StepsContentCase.svelte';

it.each(['steps', 'timeline'] as const)('renders rich %s slots on the server', profile => {
  expectTypeOf<StepsItem['title']>().toEqualTypeOf<Exclude<RenderEmptyContent, undefined>>();
  expectTypeOf<StepsDataItem['icon']>().toEqualTypeOf<RenderEmptyContent>();
  expectTypeOf<TimelineItem['content']>().toEqualTypeOf<RenderEmptyContent>();
  const { body } = render(StepsContentCase, { props: { profile } });
  const markup = body.replace(/<!--[\s\S]*?-->/g, '');

  expect(markup).toContain('Phase 0: 0<strong data-step-content-fragment="title">Ready</strong>!');
  expect(markup).toContain('Details 0: 0<input');
  expect(markup).toMatch(/<div[^>]*data-ant-step-part="content"[^>]*><\/div>/);
  expect(markup).toContain('<span data-step-content-fragment="icon">S</span>0+');
});
