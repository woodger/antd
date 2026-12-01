import { render } from 'svelte/server';
import { expect, test } from 'vitest';
import FeedbackCssObjects from '../../browser/fixtures/FeedbackCssObjects.svelte';

const modes = ['empty', 'result', 'spin', 'spin-nested'] as const;

test.each(modes)('%s serializes provider and local styles in the public package SSR', mode => {
  const { body } = render(FeedbackCssObjects, { props: { mode } });
  const rootStyle = /class="[^"]*\bprobe-slot-root\b[^"]*"[^>]*style="([^"]*)"/.exec(body)?.[1];

  expect(rootStyle).toContain('outline-offset:9px');
  expect(rootStyle).toContain('--probe-provider:direct');
  expect(rootStyle).toContain('--probe-owner:direct');
  expect(body).toContain('aria-label="Draft"');
  expect(body).not.toContain('[object Object]');
});
