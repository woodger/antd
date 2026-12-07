import type {
  RateCharacterInfo, RateCharacterRenderer, RateProps, RateStarNode,
  RateStarRenderer, RateStarRenderResult, RenderEmptyContent
} from '@woodger/antd';
import type { Snippet } from 'svelte';
import { render } from 'svelte/server';
import { expect, expectTypeOf, it } from 'vitest';
import Fixture from '../../browser/fixtures/RateCharacterFixtures.svelte';
import ComputedFixture from '../../browser/fixtures/RateComputedRenderFixture.svelte';
import { readRateMarkup, type RateRenderCall } from '../../browser/rate/rate-computed-render-driver';
import reference from '../../reference/ant-design-rate-computed-render-reference.json';

it('renders structured Rate graphics in both layers without changing radio semantics', () => {
  expectTypeOf<readonly RenderEmptyContent[]>().toExtend<RateProps['character']>();
  expectTypeOf<Snippet<[RateCharacterInfo]>>().toExtend<RateProps['character']>();
  expectTypeOf<RateCharacterRenderer>().toExtend<RateProps['character']>();
  expectTypeOf<Snippet<[Snippet, RateCharacterInfo]>>().toExtend<RateProps['characterRender']>();
  expectTypeOf<RateStarRenderer>().toExtend<RateProps['characterRender']>();
  expectTypeOf<RateStarRenderer['render']>()
    .toEqualTypeOf<(original: RateStarNode, info: RateCharacterInfo) => RateStarRenderResult>();

  const { body } = render(Fixture, { props: { direction: 'ltr' } });

  expect(body.match(/<b data-probe-symbol[^>]*>star<\/b>/g)).toHaveLength(6);
  expect(body.match(/role="radio"/g)).toHaveLength(3);
});

it.each(reference.server)('computes each symbol before its star on SSR (disabled=$disabled)', ({
  disabled, calls, view
}) => {
  const actualCalls: RateRenderCall[] = [];
  const { body } = render(ComputedFixture, { props: {
    direction: 'ltr',
    disabled,
    observe: call => { actualCalls.push(call); }
  } });

  expect(actualCalls).toEqual(calls);
  expect(readRateMarkup(body)).toEqual(view);
});
