import { expect, it } from 'vitest';
import splitterCase from '../../browser/fixtures/ant-design-splitter-css-object-reference.json';
import masonryCase from '../../browser/fixtures/ant-design-masonry-css-object-reference.json';
import { renderCssObjects } from '../../browser/fixtures/splitter-masonry-css-object.server';
import registry from '../../porting-registry';

it('records repeated measurements with the pinned distribution and archive hash', () => {
  for (const source of [splitterCase, masonryCase]) {
    expect(source.reference).toMatchObject({
      version: registry.upstream.version, revision: registry.upstream.revision, captures: 2
    });
    expect(source.reference.archives).toContainEqual(expect.objectContaining({
      name: `antd-${registry.upstream.version}.tgz`, sha256: registry.upstream.archiveSha256
    }));
  }
});

it('renders Splitter CSS objects on the surface, panel and dragger before measurement', () => {
  const { body } = renderCssObjects('splitter');
  const first = body.match(/<div[^>]*\bprobe-first\b[^>]*>/)?.[0];
  const dragger = body.match(/<div[^>]*\bprobe-dragger\b[^>]*>/)?.[0];

  expect(body).toContain('width:400px;height:120px');
  expect(first).toContain('flex-basis:160px;flex-grow:0;flex-shrink:0');
  expect(first).toContain('outline-offset:0;--probe-panel:panel-local;--probe-keep-panel:panel');
  expect(dragger).toContain('outline-offset:0;--probe-dragger:local');
  expect(dragger).not.toContain('--probe-keep-dragger');
  expect(body).not.toContain('[object Object]');
});

it('serializes Masonry root CSS objects before its measured items are mounted', () => {
  const { body } = renderCssObjects('masonry');
  const root = body.match(/<div[^>]*\bprobe-masonry\b[^>]*>/)?.[0];

  expect(root).toContain('height:220px');
  expect(root).toContain('width:400px');
  expect(root).toContain('outline-offset:0');
  expect(root).toContain('--probe-columns:2');
  expect(body).not.toContain('probe-editor-box');
  expect(body).not.toContain('[object Object]');
});
