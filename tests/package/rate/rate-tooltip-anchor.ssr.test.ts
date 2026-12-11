import { expect, it } from 'vitest';
import { Rate } from '@woodger/antd';
import Fixture from '../../browser/fixtures/RateTooltipAnchorFixture.svelte';
import { renderRateTooltipAnchor } from '../../browser/fixtures/rate-tooltip-anchor.server';
import reference from '../../browser/fixtures/ant-design-rate-tooltip-anchor-reference.json';
import registry from '../../porting-registry';
import { render } from 'svelte/server';

it('renders native list items and keeps their eager tooltip panels outside the list', () => {
  const { body } = renderRateTooltipAnchor();
  const list = body.match(/<ul\b[^>]*id="rate-anchor"[^>]*>[\s\S]*?<\/ul>/)?.[0] ?? '';

  expect(list.match(/<li\b/g)).toHaveLength(3);
  expect(list).not.toContain('ant-tooltip-trigger');
  expect(list).not.toContain('role="tooltip"');
  expect(body.match(/role="tooltip"[^>]*\shidden(?:\s|=|>)/g)).toHaveLength(3);
});

it('keeps popup host lookup in the browser and pins the browser oracle', () => {
  const { body } = render(Fixture, { props: { profile: 'actions' } });

  expect(body).toContain('id="rate-hint-0"');
  expect(body).toContain('id="rate-hint-2"');
  expect(reference.reference).toMatchObject({
    version: registry.upstream.version,
    revision: registry.upstream.revision
  });
});

it.each([undefined, true])('gates a direct body without title during SSR with open=%s', open => {
  let calls = 0;
  const popup = { render: () => {
    calls += 1;
    return 'Rating popup';
  } };
  const tooltip = { defaultOpen: true, popup, ...(open === undefined ? {} : { open }) };

  const { body } = render(Rate, { props: { count: 1, tooltips: [tooltip] } });

  expect(calls).toBe(open === true ? 1 : 0);
  expect(body).toContain('role="radio"');
  expect(body).not.toContain('Rating popup');
});
