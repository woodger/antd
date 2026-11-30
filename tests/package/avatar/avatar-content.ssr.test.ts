import type { AvatarProps, RenderEmptyContent } from '@woodger/antd';
import { render } from 'svelte/server';
import { expect, expectTypeOf, it } from 'vitest';
import Fixture from '../../browser/fixtures/AvatarContentFixtures.svelte';

it('renders structured icon and fallback content through the public Avatar props', () => {
  expectTypeOf<readonly RenderEmptyContent[]>().toExtend<AvatarProps['icon']>();
  expectTypeOf<readonly RenderEmptyContent[]>().toExtend<AvatarProps['children']>();

  const { body } = render(Fixture, { props: { id: 'numeric' } });

  expect(body.match(/<b data-avatar-mark[^>]*>A<\/b>/g)).toHaveLength(2);
  expect(body).toMatch(/data-avatar-probe="zero-icon"[^>]*class="[^"]*ant-avatar-icon/);
  expect(body).toContain('data-avatar-src');
});
