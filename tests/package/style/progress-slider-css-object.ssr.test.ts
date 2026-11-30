import { render } from 'svelte/server';
import { expect, test } from 'vitest';
import { Progress, Slider } from '@woodger/antd';
import ProgressCssObjects from '../../browser/fixtures/ProgressCssObjects.svelte';
import SliderCssObjects from '../../browser/fixtures/SliderCssObjects.svelte';

/** Reads complete style attributes of SSR nodes marked by the fixture or package. */
function stylesOf(body: string, marker: string): string[] {
  const tags = body.match(/<[a-z][^>]*>/g) ?? [];
  return tags.filter(tag => tag.includes(marker))
    .map(tag => tag.match(/\bstyle="([^"]*)"/)?.[1] ?? '');
}

test('Progress applies CSS objects to the rendered line and SVG paths during SSR', () => {
  const { body } = render(ProgressCssObjects);

  const roots = stylesOf(body, 'data-ant-progress-root=');
  const [lineRail] = stylesOf(body, 'data-ant-progress-part="rail"');
  const railHeights = lineRail.split(';').filter(property => property.startsWith('height:'));
  const paintedPaths = stylesOf(body, 'data-ant-progress-circle-path=')
    .filter(style => style.includes('fill-opacity:0.25'));

  expect(roots.filter(style => style.includes('outline-offset:0')
    && style.includes('--probe-owner:local'))).toHaveLength(6);
  expect(railHeights.at(-1)).toBe('height:0');
  expect(lineRail).toContain('stroke-opacity:0.7');
  expect(paintedPaths).toHaveLength(9);
  expect(body).not.toContain('probe-indicator-mini');
});

test('Slider serializes CSS objects for both modes, marks and dot callbacks on SSR', () => {
  const { body } = render(SliderCssObjects);

  const roots = stylesOf(body, 'probe-root ');
  const marks = stylesOf(body, 'ant-slider-mark-text ');
  const dots = stylesOf(body, 'ant-slider-dot ');

  expect(roots.filter(style => style.includes('outline-offset:0')
    && style.includes('--probe-owner:local'))).toHaveLength(2);
  expect(marks.filter(style => style.includes('left:0;')
    && style.includes('font-weight:600'))).toHaveLength(2);
  expect(dots.filter(style => style.includes('--probe-dot:40')
    && style.includes('opacity:0.5') && style.includes('border-color:#216c44'))).toHaveLength(2);
});

test('CSS nulls clear generated geometry on Progress and Slider before hydration', () => {
  const { body: circle } = render(Progress, { props: {
    type: 'circle', styles: { body: { width: null }, track: { fillOpacity: null } }
  } });
  const { body: slider } = render(Slider, { props: {
    defaultValue: 25,
    marks: { 25: { label: 'Quarter', style: { left: null, fontWeight: 600 } } }
  } });

  expect(circle).toContain('height:auto;aspect-ratio:1');
  expect(circle).not.toContain('width:120px');
  expect(circle.match(/fill-opacity: ?0/g)).toHaveLength(1);
  const [quarterMark] = stylesOf(slider, 'ant-slider-mark-text ');
  expect(quarterMark).toContain('font-weight:600');
  expect(quarterMark).not.toContain('left:');
});
