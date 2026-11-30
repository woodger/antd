import type { RenderEmptyContent, SegmentedOption } from '@woodger/antd';
import { render } from 'svelte/server';
import { expect, expectTypeOf, it } from 'vitest';
import Fixture from '../../browser/fixtures/SegmentedContentFixtures.svelte';

it('renders nested Segmented labels and icons in the public package', () => {
  expectTypeOf<readonly RenderEmptyContent[]>().toExtend<SegmentedOption['label']>();
  expectTypeOf<readonly RenderEmptyContent[]>().toExtend<SegmentedOption['icon']>();

  const { body } = render(Fixture, { props: { profile: 'horizontal' } });

  expect(body).toMatch(/<b data-probe-label[^>]*>brief<\/b>/);
  expect(body).toMatch(/<i data-probe-icon[^>]*>A<\/i>/);
  expect(body).toContain('aria-label="Icon choice"');
  expect(body).toContain('title="false"');
});
