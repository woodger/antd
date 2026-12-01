import { render } from 'svelte/server';
import { expect, it } from 'vitest';
import Fixture from '../../browser/fixtures/CascaderTokenSearchFixture.svelte';
import registry from '../../porting-registry';
import observation from '../../reference/ant-design-cascader-token-search-observation.json';

it('keeps token search and the client closed-state pass out of server rendering', () => {
  expect(observation.reference).toMatchObject({
    version: registry.upstream.version,
    revision: registry.upstream.revision
  });
  const { body } = render(Fixture, { props: { kind: 'function' } });

  expect(body).toContain('role="combobox"');
  expect(body).toMatch(/id="token-events">\[\]<\/output>/);
  expect(body).toMatch(/id="token-splits">\[\]<\/output>/);
  expect(body).not.toMatch(/\stokenseparators\s*=/i);
});
