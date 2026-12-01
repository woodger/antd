import { render } from 'svelte/server';
import { expect, test } from 'vitest';
import TransferCssObjects from '../../browser/fixtures/TransferCssObjects.svelte';

test('Transfer serializes CSS objects for native nodes and keeps snippet styles as CSS text', () => {
  const { body } = render(TransferCssObjects);

  expect(body).toMatch(/class="[^"]*\bprobe-transfer\b[^"]*"[^>]*style="[^"]*outline-offset:0[;"]/);
  expect(body).toMatch(/class="[^"]*\bprobe-source\b[^"]*"[^>]*style="[^"]*width:230px[;"]/);
  expect(body).toMatch(/class="[^"]*\bprobe-row-icon\b[^"]*"[^>]*style="[^"]*padding-inline-end:0[;"]/);
  expect(body).toMatch(/class="probe-footer" style="font-weight:400">left<\/span>/);
  expect(body).toMatch(/class="[^"]*\bprobe-standalone\b[^"]*"[^>]*style="width:176px;outline-offset:0"/);
  expect(body).toContain('class="probe-custom-list" style="margin-block-start:0;--probe-list:local"');
  expect(body).toContain('class="probe-standalone-footer" style="width:180px;outline-offset:6px"');
  expect(body).toContain('class="probe-operation" style="margin-block-start:0;--probe-action:standalone"');
  expect(body).not.toContain('[object Object]');
});
