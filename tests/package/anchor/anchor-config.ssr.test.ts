import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import registry from '../../porting-registry';
import reference from '../../browser/fixtures/ant-design-anchor-config-reference.json';
import AnchorConfigFixtures from '../../browser/fixtures/AnchorConfigFixtures.svelte';

describe('Anchor configuration public package SSR', () => {
  it('pins the official source revision and archive', () => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version,
      revision: registry.upstream.revision,
      archiveSha256: registry.upstream.archiveSha256
    });
  });

  it('renders the CSS object root layers in the measured order', () => {
    const sample = reference.cases.find(entry => entry.name === 'root-priority');
    expect(sample).toBeDefined();

    const { body } = render(AnchorConfigFixtures, { props: { sample, probeSSR: true } });

    expect(body).toContain('background-color:#ffff00;margin-top:3px;padding-top:2px;max-height:223px');
    expect(body).not.toContain('[object Object]');
  });

  for (const sample of reference.cases) {
    it(`renders source semantic slots and native links without reading DOM for ${sample.name}`, () => {
      const { body } = render(AnchorConfigFixtures, { props: { sample, probeSSR: true } });

      for (const nodes of Object.values(sample.expected)) {
        for (const node of nodes) {
          for (const name of node.classes) expect(body).toContain(name);
        }
      }

      expect(body).toContain('href="#anchor-config-two"');
      expect(body).not.toContain('ant-anchor-link-title-active');
    });
  }
});
