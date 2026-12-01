import { expect, it } from 'vitest';
import flexCase from '../../browser/fixtures/ant-design-flex-css-object-reference.json';
import spaceCase from '../../browser/fixtures/ant-design-space-css-object-reference.json';
import layoutCase from '../../browser/fixtures/ant-design-layout-css-object-reference.json';
import { renderLayoutCssObjects } from '../../browser/fixtures/layout-css-object.server';
import registry from '../../porting-registry';

it('records two captures of each layout family from the pinned browser distribution', () => {
  for (const source of [flexCase, spaceCase, layoutCase]) {
    expect(source.reference).toMatchObject({
      version: registry.upstream.version,
      revision: registry.upstream.revision,
      captures: 2
    });
    expect(source.reference.archives).toContainEqual(expect.objectContaining({
      name: `antd-${registry.upstream.version}.tgz`, sha256: registry.upstream.archiveSha256
    }));
  }
});

it('serializes Flex object overrides at their order relative to longhands on a custom root', () => {
  const { body } = renderLayoutCssObjects('flex');
  const root = body.match(/<section[^>]*id="probe-flex"[^>]*>/)?.[0];

  expect(root).toContain('flex:2;flex-grow:3;gap:8px;row-gap:31px');
  expect(root).toContain('outline-offset:0;--probe-flex:local;--probe-keep:keep');
  expect(body).not.toContain('[object Object]');
});

it('serializes Space slots, Compact, and Addon before mounting', () => {
  const { body } = renderLayoutCssObjects('space');

  expect(body).toContain('flex-wrap:nowrap;column-gap:11px;row-gap:4px;gap:21px');
  expect(body).toContain('padding-inline-end:0;--probe-item:local;--probe-keep:item');
  expect(body).toContain('opacity:0;--probe-separator:local;--probe-keep:separator');
  expect(body).toContain('margin-inline-start:0;--probe-compact:local');
  expect(body).toContain('padding-inline-end:0;--probe-addon:local');
  expect(body).not.toContain('[object Object]');
});

it('keeps the Sider dimensions and styled zero-width trigger in server markup', () => {
  const { body } = renderLayoutCssObjects('layout');
  const sider = body.match(/<aside[^>]*id="probe-sider"[^>]*>/)?.[0];
  const header = body.match(/<header[^>]*id="probe-header"[^>]*>/)?.[0];

  expect(sider).toContain('width:170px;flex:0 0 170px;flex-grow:4');
  expect(sider).toContain('max-width:170px;min-width:170px');
  expect(header).toContain('margin-inline-start:0;--probe-header:local');
  expect(header).not.toContain('--probe-layout');
  expect(body).toContain('padding-inline-start:0;--probe-body:local');
  expect(body).toContain('margin-block-start:0;--probe-zero:local');
  expect(body).not.toContain('[object Object]');
});
