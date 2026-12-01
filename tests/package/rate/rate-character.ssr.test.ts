import type { RateCharacterInfo, RateProps, RenderEmptyContent } from '@woodger/antd';
import type { Snippet } from 'svelte';
import { render } from 'svelte/server';
import { expect, expectTypeOf, it } from 'vitest';
import Fixture from '../../browser/fixtures/RateCharacterFixtures.svelte';

it('renders structured Rate graphics in both layers without changing radio semantics', () => {
  expectTypeOf<readonly RenderEmptyContent[]>().toExtend<RateProps['character']>();
  expectTypeOf<Snippet<[RateCharacterInfo]>>().toExtend<RateProps['character']>();

  const { body } = render(Fixture, { props: { direction: 'ltr' } });

  expect(body.match(/<b data-probe-symbol[^>]*>star<\/b>/g)).toHaveLength(6);
  expect(body.match(/role="radio"/g)).toHaveLength(3);
});
