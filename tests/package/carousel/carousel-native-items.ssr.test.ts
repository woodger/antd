import { Carousel, type CarouselSlideItem } from '@woodger/antd';
import { createRawSnippet } from 'svelte';
import { render } from 'svelte/server';
import { expect, it } from 'vitest';
import { carouselItemWidths } from '../../browser/carousel/carousel-native-items-driver';
import source from '../../reference/ant-design-carousel-native-items-reference.json';

it.each(source.ssr)('SSR retains authored tags and source geometry with variableWidth=$variableWidth', sample => {
  const glyph = createRawSnippet(() => ({ render: () => '<path d="M0 0L8 8"></path>' }));
  const items: readonly CarouselSlideItem[] = [
    { tag: 'a', width: carouselItemWidths[0], attributes: { 'data-server-item': 'link' }, children: 'Link' },
    { tag: 'input', width: carouselItemWidths[1], attributes: { 'data-server-item': 'field',
      defaultValue: 'Draft seed' } },
    { tag: 'svg', width: carouselItemWidths[3], attributes: { 'data-server-item': 'glyph',
      viewBox: '0 0 10 10' }, children: glyph }
  ];
  const { body } = render(Carousel, { props: {
    items, variableWidth: sample.variableWidth, slidesPerRow: sample.variableWidth ? 1 : 2, dots: false
  } });
  const track = body.match(/class="slick-track" style="([^"]*)"/)?.[1];
  const nodes = Array.from(body.matchAll(/<(a|input|svg)\b[^>]*data-server-item="[^"]+"[^>]*>/g),
    match => match[1]);

  expect(track).toBe(sample.track);
  expect(nodes).toEqual(sample.nodes);
  expect(body).toMatch(/<input[^>]+value="Draft seed"[^>]+tabindex="-1"/);
  expect(body).toMatch(/<svg[^>]+viewBox="0 0 10 10"[^>]+tabindex="-1"/);
});
