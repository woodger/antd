import { render } from 'svelte/server';
import { expect, it } from 'vitest';
import cardCase from '../../browser/fixtures/ant-design-card-css-object-reference.json';
import descriptionsCase from '../../browser/fixtures/ant-design-descriptions-css-object-reference.json';
import Fixture from '../../browser/fixtures/CardDescriptionsCssObjectFixtures.svelte';
import registry from '../../porting-registry';

it('records two captures of Card and Descriptions from the pinned browser distribution', () => {
  for (const source of [cardCase, descriptionsCase]) {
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

it('renders Card, Meta, and Grid style objects on their separate elements', () => {
  const { body } = render(Fixture, { props: { kind: 'card' } });

  expect(body).toContain('margin-block-end:0;--probe-direct:local');
  expect(body).toContain('--probe-provider-style:card');
  expect(body).toContain('--probe-provider-style:meta');
  expect(body).toMatch(/<ul[^>]*probe-card-actions[^>]*outline-offset:0/);
  expect(body).toMatch(/<div[^>]*probe-meta-avatar[^>]*outline-offset:0/);
  expect(body).toMatch(/<div[^>]*id="probe-grid"[^>]*padding-inline-start:0/);
  expect(body).not.toContain('[object Object]');
});

it('clears a bordered cell declaration while keeping its item style marker and span ownership', () => {
  const bordered = render(Fixture, {
    props: { kind: 'descriptions', bordered: true, layout: 'vertical', initialPhase: 1 }
  }).body;
  const plain = render(Fixture, { props: { kind: 'descriptions' } }).body;
  const label = bordered.match(/<th[^>]*probe-desc-label[^>]*>/)?.[0];

  expect(label).toContain('--probe-item:native');
  expect(label).toContain('--probe-keep:desc-label');
  expect(label).not.toContain('outline-offset');
  expect(label).not.toContain('--probe-desc-label:');
  expect(plain).toMatch(/<td[^>]*probe-desc-cell[^>]*outline-offset:3px/);
  expect(plain).toMatch(/<span[^>]*probe-desc-label[^>]*outline-offset:1px/);
  expect(bordered).not.toContain('[object Object]');
});
