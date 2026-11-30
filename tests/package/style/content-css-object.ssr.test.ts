import { render } from 'svelte/server';
import { expect, test } from 'vitest';
import ContentCssObjects from '../../browser/fixtures/ContentCssObjects.svelte';

const modes = ['alert', 'divider', 'divider-line', 'statistic', 'statistic-timer'] as const;

test.each(modes)('%s renders CSS objects through the public package', mode => {
  const { body } = render(ContentCssObjects, { props: { mode } });
  const rootStyle = /class="[^"]*\bprobe-slot-root\b[^"]*"[^>]*style="([^"]*)"/.exec(body)?.[1];

  expect(rootStyle).toContain('outline-offset:9px');
  expect(rootStyle).toContain('--probe-provider:direct');
  expect(rootStyle).toContain('--probe-owner:direct');
  expect(body).toContain('aria-label="Draft"');
  expect(body).not.toContain('[object Object]');
});
