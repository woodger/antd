import { render } from 'svelte/server';
import { expect, test } from 'vitest';
import ControlCssObjects from '../../browser/fixtures/ControlCssObjects.svelte';

test('Checkbox, Radio, and Switch serialize provider and local CSS objects during SSR', () => {
  const { body } = render(ControlCssObjects);

  for (const name of ['checkbox', 'radio', 'switch']) {
    expect(body).toContain('--probe-provider:' + name);
  }
  expect(body).toContain('outline-offset:0;--probe-owner:local');
  expect(body).toContain('padding-inline-start:0');
  expect(body).toContain('letter-spacing:0');
  expect(body).not.toContain('[object Object]');
});
