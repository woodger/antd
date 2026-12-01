import { render } from 'svelte/server';
import { expect, test } from 'vitest';
import TypographyCssObjects from '../../browser/fixtures/TypographyCssObjects.svelte';

test('Typography serializes object styles on the root, operations and editor during SSR', () => {
  const { body } = render(TypographyCssObjects);

  expect(body).toMatch(/<article[^>]*class="[^"]*\bprobe-article\b[^"]*"[^>]*style="[^"]*--probe-owner:local/);
  expect(body).toMatch(/class="[^"]*\bprobe-operations\b[^"]*"[^>]*style="[^"]*margin-inline-start:0[;"]/);
  expect(body).toMatch(/class="[^"]*\bprobe-action\b[^"]*"[^>]*style="[^"]*opacity:0[;"]/);
  expect(body).toMatch(/<textarea[^>]*style="[^"]*--probe-input:local/);
  expect(body).toMatch(/class="[^"]*\bprobe-clamp\b[^"]*"[^>]*style="[^"]*-webkit-line-clamp:\s*2[;"]/);
  expect(body).not.toContain('[object Object]');
});
