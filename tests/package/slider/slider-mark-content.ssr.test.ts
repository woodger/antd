import type { SliderMarkContent } from '@woodger/antd';
import { render } from 'svelte/server';
import { expect, expectTypeOf, it } from 'vitest';
import Fixture from '../../browser/fixtures/SliderMarkContentFixtures.svelte';

it.each(['single', 'range'])('renders nested Slider marks in the %s package entry', profile => {
  expectTypeOf<readonly SliderMarkContent[]>().toExtend<SliderMarkContent>();

  const { body } = render(Fixture, { props: { profile } });

  expect(body).toMatch(/<em data-probe-choice[^>]*>boost<\/em>/);
  expect(body).toContain('aria-label="60"');
  expect(body).toContain('aria-label="80"');
});
