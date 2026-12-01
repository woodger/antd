import { render } from 'svelte/server';
import { expect, test } from 'vitest';
import { InputNumber } from '@woodger/antd';
import InputNumberCssObjects from '../../browser/fixtures/InputNumberCssObjects.svelte';

test('InputNumber serializes CSS objects for affixes, the editor and controls during SSR', () => {
  const { body } = render(InputNumberCssObjects);

  expect(body.match(/outline-offset:0;--probe-root:yes;--probe-provider:yes;--probe-owner:local/g))
    .toHaveLength(2);
  expect(body).toContain('padding-inline-end:0;opacity:0.6');
  expect(body).toContain('padding-inline-start:0;opacity:0.6');
  expect(body.match(/font-weight:600;padding-inline-end:0/g)).toHaveLength(2);
  expect(body).toContain('opacity:0.5;outline-offset:0');
});

test('InputNumber clears a CSS text property and styles both native spinner actions during SSR', () => {
  const { body } = render(InputNumber, { props: {
    mode: 'spinner',
    styles: { root: 'letter-spacing:3px;color:red', action: { width: 20 } },
    style: { letterSpacing: null }
  } });

  expect(body).toContain('color:red');
  expect(body).not.toContain('letter-spacing:');
  expect(body.match(/style="width:20px"/g)).toHaveLength(2);
});
