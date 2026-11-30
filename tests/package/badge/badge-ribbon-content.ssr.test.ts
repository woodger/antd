import type { BadgeRibbonContent, RenderEmptyContent } from '@woodger/antd';
import { render } from 'svelte/server';
import { expect, expectTypeOf, it } from 'vitest';
import Fixture from '../../browser/fixtures/BadgeRibbonContentFixtures.svelte';

it('renders authored children and a separate structured Badge.Ribbon caption', () => {
  expectTypeOf<readonly RenderEmptyContent[]>().toExtend<BadgeRibbonContent>();

  const { body } = render(Fixture, { props: { id: 'start-rtl' } });

  expect(body).toMatch(/<button[^>]*data-probe-owner[^>]*>Read 0<\/button>/);
  expect(body).toMatch(/<em data-probe-details[^>]*>changes<\/em>/);
  expect(body).toMatch(/<b data-probe-caption[^>]*>beta<\/b>/);
  expect(body).toContain('probe-ribbon-placement-start');
});
