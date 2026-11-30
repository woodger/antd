import {
  Card, type CardContent, type CardGridProps, type CardProps, type RenderEmptyContent
} from '@woodger/antd';
import { render } from 'svelte/server';
import { expect, expectTypeOf, it } from 'vitest';
import Fixture from '../../browser/fixtures/CardContentFixtures.svelte';

it('renders composed Card slots and passes authored tab labels to Tabs', () => {
  expectTypeOf<readonly RenderEmptyContent[]>().toExtend<CardContent>();
  expectTypeOf<readonly RenderEmptyContent[]>().toExtend<CardProps['children']>();
  expectTypeOf<readonly RenderEmptyContent[]>().toExtend<CardGridProps['children']>();

  const { body } = render(Fixture, { props: { id: 'card-rtl' } });

  expect(body).toMatch(/<b data-card-name[^>]*>Alpha<\/b>/);
  expect(body).toMatch(/<i data-card-cover[^>]*>Cover<\/i>/);
  expect(body).toContain('probe-card-meta-avatar');
  expect(body).toContain('<i>cell</i>');
  expect(body).toMatch(/<button[^>]*data-card-action[^>]*>Open<\/button>/);
  expect(body).toContain('<i>Beta</i>');
});

it('omits the body for arrays of empty children and keeps it for zero or an empty string', () => {
  const empty = render(Card, { props: { children: [false, [null, true]] } });
  const zero = render(Card, { props: { children: 0 } });
  const blank = render(Card, { props: { children: '' } });

  expect(empty.body).not.toContain('data-ant-card-part="body"');
  expect(zero.body).toContain('data-ant-card-part="body"');
  expect(zero.body).toContain('>0<');
  expect(blank.body).toContain('data-ant-card-part="body"');
});
