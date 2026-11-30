import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import registry from '../../porting-registry';
import GridStyleFixtures from '../../browser/fixtures/GridStyleFixtures.svelte';
import reference from '../../browser/fixtures/ant-design-grid-style-reference.json';

describe('Grid CSS objects through the public package', () => {
  it('renders the initial declarations and the responsive override during SSR', () => {
    const { body } = render(GridStyleFixtures);

    expect(reference.reference).toMatchObject({
      version: registry.upstream.version, revision: registry.upstream.revision,
      archiveSha256: registry.upstream.archiveSha256
    });
    expect(body).toMatch(/id="grid-style-row"[^>]*style="[^"]*margin-inline:4px;row-gap:7px/);
    expect(body).toMatch(/id="grid-style-col"[^>]*style="[^"]*padding-inline:10px;flex:2 2 auto/);
    expect(body).toContain('--ant-col-md-flex:0 0 32px');
    expect(body).not.toContain('--ant-col-md-flex:1 0 99px');
    expect(body).toContain('min-width:61px;padding-inline:5px;order:2');
    expect(body).toContain('min-width:73px;padding-inline:9px;opacity:0.75');
    expect(body).toContain('value="Initial"');
  });
});
