import { render } from 'svelte/server';
import { expect, it } from 'vitest';
import { QRCode } from '@woodger/antd';
import Fixture from '../../browser/fixtures/QRCodeIconPrefixFixtures.svelte';

it('renders the refresh glyph with the provider namespace and nonce', () => {
  const { body, head } = render(Fixture);

  expect(body).toContain('glyph glyph-reload');
  expect(body).toContain('data-icon="reload"');
  expect(body).toMatch(/<canvas[^>]*width="144"[^>]*height="144"/);
  expect(head).toMatch(
    /<style[^>]*data-ant-svelte-theme="icon-prefix:glyph"[^>]*nonce="qrcode-icon-nonce"/
  );
  expect(render(QRCode, { props: { value: 'test', status: 'expired' } }).body)
    .not.toContain('data-icon="reload"');
});
