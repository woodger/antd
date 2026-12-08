import { createRawSnippet, type Snippet } from 'svelte';
import { render } from 'svelte/server';
import { describe, expect, expectTypeOf, it } from 'vitest';
import {
  QRCode, type QRCodeProps, type QRCodeStatusRenderer, type RenderEmptyContent, type StatusRenderInfo
} from '@woodger/antd';
import registry from '../../porting-registry';
import computedStatus from '../../reference/ant-design-qrcode-computed-status-reference.json';
import QRCodeFixtures from '../../browser/fixtures/QRCodeFixtures.svelte';
import { qrStatuses } from '../../browser/qr-code/qrcode-computed-status-driver';

describe('QRCode package SSR', () => {
  it('renders an SVG symbol with quiet zone and a centered icon through the public export', () => {
    const props: QRCodeProps = {
      value: ['0123456789', 'Ant Design'],
      type: 'svg',
      marginSize: 4,
      icon: 'icon.svg',
      iconSize: { width: 20, height: 40 },
      'aria-label': 'Server QR code'
    };

    const body = render(QRCode, { props }).body;

    expect(body).toContain('viewBox="0 0 33 33"');
    expect(body).toContain('aria-label="Server QR code"');
    expect(body).toContain('href="icon.svg"');
    expect(body).toContain('height="8.25"');
    expect(body).toContain('width="4.125"');
    expect(body).toContain('preserveAspectRatio="none"');
    expect(body).toContain('crossorigin="anonymous"');
    expect(body).not.toContain('<canvas');
  });

  it('renders inherited semantic config without measuring or painting the fixture canvas', () => {
    const body = render(QRCodeFixtures).body;

    expect(body).toContain('id="qrcode-fixture"');
    expect(body).toContain('qrcode-context context-canvas local-canvas');
    expect(body).toContain('outline-offset:2px;outline-offset:4px;width:999px;height:999px;width:160px;height:160px');
    expect(body).toContain('aria-label="Scannable QR code"');
    expect(body).toContain('aria-label="Reference QR code"');
    expect(body).toMatch(/<canvas[^>]*width="160"[^>]*height="160"/);
    expect(body).toContain('viewBox="0 0 21 21"');
  });

  it('exports a typed computed renderer alongside the status snippet', () => {
    expectTypeOf<NonNullable<QRCodeProps['statusRender']>>()
      .toEqualTypeOf<Snippet<[StatusRenderInfo]> | QRCodeStatusRenderer>();
    expectTypeOf<QRCodeStatusRenderer['render']>()
      .toEqualTypeOf<(info: StatusRenderInfo) => RenderEmptyContent>();
    expect(computedStatus.reference).toMatchObject({
      version: registry.upstream.version,
      revision: registry.upstream.revision,
      archiveSha256: registry.upstream.archiveSha256,
      repeat: 2
    });
  });

  const samples = [
    ...qrStatuses.map(status => ({ value: 'source-code', status })),
    { value: '', status: 'expired' as const }
  ];
  it.each(samples)('renders computed status $status for value "$value" on the server', ({ value, status }) => {
    const label = createRawSnippet(() => ({ render: () => '<strong>Refresh marker</strong>' }));
    const calls: unknown[] = [];
    const onRefresh = () => { throw new Error('Unexpected refresh during SSR'); };
    const statusRender: QRCodeStatusRenderer = {
      /** Records the source arguments and exercises nested and empty content. */
      render(info) {
        calls.push({ status: info.status, locale: info.locale, sameRefresh: info.onRefresh === onRefresh });
        if (info.status === 'loading') return 0;
        if (info.status === 'expired') return [label, [0, null, false]];
        return undefined;
      }
    };

    const { body } = render(QRCode, { props: { type: 'svg', value, status, statusRender, onRefresh } });
    const cover = body.match(/<div class="ant-qrcode-cover[^"]*">(.*?)<\/div>/s)?.[1];
    const actual = {
      value, status, calls,
      cover: cover?.replace(/<!--[\s\S]*?-->/g, '').trim() ?? null,
      drawing: body.includes('<svg')
    };

    expect(actual).toEqual(computedStatus.server.find(sample => sample.value === value && sample.status === status));
  });
});
