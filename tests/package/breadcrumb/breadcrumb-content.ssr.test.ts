import type { BreadcrumbContent, RenderEmptyContent } from '@woodger/antd';
import { render } from 'svelte/server';
import { expect, expectTypeOf, it } from 'vitest';
import Fixture from '../../browser/fixtures/BreadcrumbContentFixtures.svelte';

it('renders authored breadcrumb labels, inherited separators, and dropdown icons', () => {
  expectTypeOf<readonly RenderEmptyContent[]>().toExtend<BreadcrumbContent>();

  const { body } = render(Fixture, { props: { id: 'breadcrumb-rtl' } });

  expect(body).toMatch(/<b data-crumb-home[^>]*>First<\/b>/);
  expect(body).toMatch(/<i data-crumb-chevron[^>]*>↓<\/i>/);
  expect(body).toContain('<i>›</i>');
  expect(body).toContain('<i>§</i>');
  expect(body).toContain('href="#/accounts/42"');
  expect(body).toContain('Account :id ');
  expect(body).toContain('Report 42');
});
