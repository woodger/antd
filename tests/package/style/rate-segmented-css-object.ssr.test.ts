import { render } from 'svelte/server';
import { expect, test } from 'vitest';
import { Segmented } from '@woodger/antd';
import RateSegmentedCssObjects from '../../browser/fixtures/RateSegmentedCssObjects.svelte';

test('Rate and Segmented serialize provider and local CSS objects during SSR', () => {
  const { body } = render(RateSegmentedCssObjects);

  expect(body).toContain('outline-offset:0;padding-inline-start:0;--probe-rate-context:yes');
  expect(body).toContain('outline-offset:0;--probe-root:yes;--probe-segmented-context:yes');
  expect(body.match(/opacity:0\.8;padding-inline-start:0/g)).toHaveLength(3);
  expect(body.match(/font-weight:600;letter-spacing:0/g)).toHaveLength(3);
  expect(body.match(/font-size:14px;margin-inline-end:0/g)).toHaveLength(2);
});

test('Segmented clears a semantic root property when the direct CSS value is null', () => {
  const { body } = render(Segmented, { props: {
    options: ['One'],
    style: { opacity: null },
    styles: { root: { opacity: 0.8 }, item: { paddingLeft: 0 } }
  } });

  expect(body).toContain('style="padding-left:0"');
  expect(body).not.toContain('opacity:');
});
