import { render } from 'svelte/server';
import { expect, it } from 'vitest';
import Fixture from '../../browser/fixtures/CollapseCssObjectFixtures.svelte';
import reference from '../../browser/fixtures/ant-design-collapse-css-object-reference.json';
import registry from '../../porting-registry';

it('applies CSS object overrides to Collapse and its styled item before mount', () => {
  expect(reference.reference).toMatchObject({
    version: registry.upstream.version,
    revision: registry.upstream.revision,
    captures: 2
  });
  expect(reference.reference.archives).toContainEqual(expect.objectContaining({
    name: `antd-${registry.upstream.version}.tgz`, sha256: registry.upstream.archiveSha256
  }));
  const { body } = render(Fixture);
  const root = body.match(/<div[^>]*probe-root[^>]*>/)?.[0];
  const header = body.match(/<button[^>]*probe-header[^>]*>/)?.[0];
  const preview = body.match(/<span[^>]*id="probe-arrow-body"[^>]*>/)?.[0];

  expect(root).toContain('margin-block-start:0');
  expect(root).toContain('--probe-root:local');
  expect(header).toContain('outline-offset:0;--probe-header:item;--probe-keep:header');
  expect(preview).toContain('outline-offset:0;--probe-body:item;--probe-keep:body');
  expect(body).toMatch(/<div[^>]*id="probe-item"[^>]*--probe-item:local/);
  expect(body).not.toContain('[object Object]');
});

it('keeps unrelated provider declarations when item CSS objects clear slot properties', () => {
  const { body } = render(Fixture, { props: { initialPhase: 1 } });
  const panel = body.match(/<div[^>]*class="[^"]*\bprobe-body\b[^"]*"[^>]*>/)?.[0];

  expect(panel).toContain('--probe-keep:body');
  expect(panel).not.toContain('outline-offset');
  expect(panel).not.toContain('--probe-body:');
});
