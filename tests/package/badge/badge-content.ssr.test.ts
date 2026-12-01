import type { BadgeCount, BadgeText, RenderEmptyContent } from '@woodger/antd';
import { render } from 'svelte/server';
import { expect, expectTypeOf, it } from 'vitest';
import Fixture from '../../browser/fixtures/BadgeContentFixtures.svelte';

it('renders custom Badge count arrays without ScrollNumber or a numeric description', () => {
  expectTypeOf<readonly RenderEmptyContent[]>().toExtend<BadgeCount>();

  const { body } = render(Fixture, { props: { profile: 'wrapped', only: 'rich' } });

  expect(body).toMatch(/<b data-probe-count[^>]*>review<\/b>/);
  expect(body).not.toContain('ant-scroll-number');
  expect(body).not.toContain('data-numeric-count');
  expect(body).not.toContain('aria-describedby');
});

it('renders nested status text beside the standalone Badge dot', () => {
  expectTypeOf<readonly RenderEmptyContent[]>().toExtend<BadgeText>();

  const { body } = render(Fixture, { props: { profile: 'standalone', only: 'status' } });

  expect(body).toContain('ant-badge-status-dot');
  expect(body).toMatch(/<i data-probe-status[^>]*>open<\/i>/);
});
