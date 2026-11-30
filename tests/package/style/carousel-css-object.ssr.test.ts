import { render } from 'svelte/server';
import { expect, test } from 'vitest';
import CarouselCssObjects from '../../browser/fixtures/CarouselCssObjects.svelte';

test('Carousel serializes styles on the inner slider for the default server breakpoint', () => {
  const { body } = render(CarouselCssObjects);

  const inner = [...body.matchAll(/class="[^"]*\bprobe-slider\b[^"]*"[^>]*style="([^"]*)"/g)];
  expect(inner).toHaveLength(3);
  for (const [, declarations] of inner) {
    expect(declarations.split(';')).toEqual(expect.arrayContaining([
      'outline-offset:0',
      'padding-inline-start:0',
      '--probe-provider:yes',
      '--probe-owner:local'
    ]));
  }
  expect(body.match(/class="[^"]*\bprobe-outer\b[^"]*"[^>]*--probe-provider/g)).toBeNull();
  expect(body).not.toContain('opacity:0.7');
});
