import { render } from 'svelte/server';
import { expect, it } from 'vitest';
import appCase from '../../browser/fixtures/ant-design-app-css-object-reference.json';
import watermarkCase from '../../browser/fixtures/ant-design-watermark-css-object-reference.json';
import Fixture from '../../browser/fixtures/AppWatermarkCssObjects.svelte';
import registry from '../../porting-registry';

it('records the pinned build and the observed Watermark shorthand update difference', () => {
  for (const source of [appCase, watermarkCase]) {
    expect(source.reference).toMatchObject({
      version: registry.upstream.version, revision: registry.upstream.revision, captures: 2
    });
    expect(source.reference.archives).toContainEqual(expect.objectContaining({
      name: `antd-${registry.upstream.version}.tgz`, sha256: registry.upstream.archiveSha256
    }));
  }
  expect(watermarkCase.frames.live[1].style['overflow-x']).toBe('');
  expect(watermarkCase.frames.fresh[1]['overflow-x']).toBe('scroll');
});

it('forwards serialized CSS objects to the custom App root during SSR', () => {
  const { body } = render(Fixture, { props: { kind: 'app' } });
  const root = body.match(/<main[^>]*>/)?.[0];

  expect(root).toContain('aria-label="Styled App"');
  expect(root).toContain('outline-offset:0;--probe-owner:local;--probe-keep:app');
  expect(body).not.toContain('[object Object]');
});

it('merges Watermark position and overflow properties before the browser paints the tile', () => {
  const { body } = render(Fixture, { props: { kind: 'watermark' } });
  const root = body.match(/<div[^>]*\bprobe-wrapper\b[^>]*>/)?.[0];

  expect(root).toContain('position:relative;overflow:auto');
  expect(root).toMatch(/overflow:auto;[^"]*overflow-x:scroll/);
  expect(root).toContain('width:360px;height:100px');
  expect(body).not.toContain('data:image/png');
  expect(body).not.toContain('[object Object]');
});
