import { render } from 'svelte/server';
import { expect, test } from 'vitest';
import CalendarCssObjects from '../../browser/fixtures/CalendarCssObjects.svelte';

test('Calendar serializes CSS objects on date and month cells and preserves custom render boundaries', () => {
  const { body } = render(CalendarCssObjects);

  expect(body.match(/outline-offset:0;--probe-root:yes;--probe-provider:yes;--probe-owner:local/g))
    .toHaveLength(3);
  expect(body.match(/padding-inline-end:0;vertical-align:bottom/g)).toHaveLength(96);
  expect(body.match(/margin-block-start:0;opacity:0\.7/g)).toHaveLength(54);

  const custom = body.slice(body.indexOf('id="probe-custom"'));
  expect(custom).toContain('probe-custom-cell');
  expect(custom).not.toMatch(/probe-header|probe-item-content/);
  const weekCells = body.match(/<td[^>]*class="[^"]*\bant-picker-cell-week\b[^"]*"[^>]*>/g);
  expect(weekCells).toHaveLength(6);
  expect(weekCells?.every(cell => !cell.includes('style='))).toBe(true);
});
