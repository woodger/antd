import { render } from 'svelte/server';
import { expect, test } from 'vitest';
import TagCssObjects from '../../browser/fixtures/TagCssObjects.svelte';

test('Tag serializes CSS objects on root, content, close and checkable group options', () => {
  const { body } = render(TagCssObjects);

  expect(body).toMatch(/probe-tag[^>]*style="[^"]*background-color:#cdeedd/);
  expect(body).toMatch(/probe-icon[^>]*style="margin-inline-end:0;opacity:0\.8"/);
  expect(body).toMatch(/probe-content[^>]*style="font-weight:600;padding-inline-start:0"/);
  expect(body).toMatch(/probe-close[^>]*style="padding-inline-start:0;opacity:0\.6"/);
  expect(body).toMatch(/probe-option-b[^>]*style="[^"]*border-width:0;font-weight:700/);
});

test('Tag CSS nulls clear computed colors and inherited option styles before hydration', () => {
  const { body } = render(TagCssObjects, { props: { initialPhase: 1 } });

  const root = body.match(/probe-tag[^>]*style="([^"]*)"/)?.[1];
  const options = [...body.matchAll(/probe-option-[ab][^>]*style="([^"]*)"/g)];
  expect(root).toContain('--probe-root:yes');
  expect(root).not.toMatch(/(?:^|;)(?:color|background-color|border-color|outline-offset):/);
  expect(options).toHaveLength(2);
  expect(options[0][1]).toContain('border-width:2px');
  expect(options[1][1]).not.toMatch(/(?:^|;)(?:border-width|font-weight|outline-offset):/);
});
