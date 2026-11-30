import { render } from 'svelte/server';
import { expect, test } from 'vitest';
import FloatButtonCssObjects from '../../browser/fixtures/FloatButtonCssObjects.svelte';

test('FloatButton serializes object styles in native slots on the server', () => {
  const { body } = render(FloatButtonCssObjects);

  expect(body).toMatch(
    /class="[^"]*\bprobe-float-button\b[^"]*"[^>]*style="[^"]*outline-offset:0[;"]/
  );
  expect(body).toMatch(
    /class="[^"]*\bprobe-float-group\b[^"]*"[^>]*style="[^"]*--probe-group:local[;"]/
  );
  expect(body).toMatch(
    /class="[^"]*\bant-float-btn-group-list\b[^"]*"[^>]*style="[^"]*padding-block-start:0[;"]/
  );
  expect(body).toMatch(
    /class="[^"]*\bant-float-btn-group-trigger\b[^"]*"[^>]*style="[^"]*border-width:0[;"]/
  );
  expect(body).toMatch(
    /class="[^"]*\bprobe-float-back-top\b[^"]*"[^>]*style="[^"]*--ant-float-btn-progress:0\.125turn[;"]/
  );
  expect(body).not.toContain('probe-float-child');
  expect(body).not.toContain('--probe-ignored');
  expect(body).not.toContain('[object Object]');
});
