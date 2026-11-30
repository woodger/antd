import { render } from 'svelte/server';
import { expect, it } from 'vitest';
import Fixture, { type CascaderSemanticProfile }
  from '../../browser/fixtures/CascaderSemanticFixtures.svelte';
import reference from '../../reference/ant-design-cascader-semantic-reference.json'
  with { type: 'json' };

const profiles: CascaderSemanticProfile[] = ['default', 'single', 'multiple'];

for (const profile of profiles) {
  for (const { phase, props } of reference.profiles[profile].frames) {
    it('renders Cascader semantic classes and styles in ' + profile + ' phase ' + phase, () => {
      const { body } = render(Fixture, { props: { profile, initialPhase: phase } });
      const snapshot = {
        ...props,
        presentation: { ...props.presentation, size: props.presentation.size ?? 'medium' }
      };
      const marker = encodeURIComponent(JSON.stringify(snapshot));
      const providerStyle = body.match(/--semantic-provider:([^;"]+)/)?.[1];
      const localStyle = body.match(/--semantic-local:([^;"]+)/)?.[1];

      expect(body).toContain('sem-provider sem-' + (props.field ?? 'default'));
      expect(body).toContain('--semantic-region:' + (props.region ?? 'none'));
      expect(providerStyle).toBe(marker);
      expect(localStyle).toBe(marker);
    });
  }
}
