import { render } from 'svelte/server';
import { expect, test } from 'vitest';
import { QRCode } from '@woodger/antd';
import QRCodeCssObjects from '../../browser/fixtures/QRCodeCssObjects.svelte';

test('QRCode serializes CSS objects and applies direct dimensions to both drawings during SSR', () => {
  const { body } = render(QRCodeCssObjects);

  const roots = [...body.matchAll(/class="[^"]*\bprobe-root\b[^"]*"[^>]*style="([^"]*)"/g)];
  expect(roots).toHaveLength(2);
  for (const [, style] of roots) {
    expect(style.split(';')).toEqual(expect.arrayContaining([
      'outline-offset:0',
      '--probe-root:yes',
      '--probe-provider:yes',
      '--probe-owner:local',
      'width:184px',
      'height:166px'
    ]));
  }
  expect(body.match(/opacity:0\.8;padding-inline-start:0/g)).toHaveLength(2);
  expect(body).toMatch(/<svg[^>]*style="width:184px;height:166px"/);
  expect(body).toMatch(/<canvas[^>]*style="width:184px;height:166px"/);
});

test('QRCode honors zero drawing width and uses size for a null direct height', () => {
  const { body } = render(QRCode, { props: {
    value: 'Parity test',
    type: 'svg',
    size: 155,
    style: { width: 0, height: null },
    styles: { root: { width: 200, height: 220 } }
  } });

  expect(body).toContain('width:0;height:155px');
  expect(body).not.toContain('height:220px');
  expect(body).toMatch(/<svg[^>]*style="width:0"/);
});
