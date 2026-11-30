import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import TabsCssObjectFixtures from '../../browser/fixtures/TabsCssObjectFixtures.svelte';

describe('packaged Tabs CSS objects', () => {
  it('serializes the header, custom bar and active panel CSS in their authored order', () => {
    const { body } = render(TabsCssObjectFixtures);

    expect(body).toContain('margin-block-start:12px;--tabs-root:local-direct;--tabs-keep:root');
    expect(body).toContain('margin-bottom:5px;padding-top:8px;--tabs-header:provider');
    expect(body).toContain('data-header="margin-bottom:5px;padding-top:8px"');
    expect(body).toContain('padding-inline-start:16px;font-weight:610;--tabs-content:provider');
    expect(body).not.toContain('[object Object]');
    expect(body).not.toContain('role="listbox"');
  });

  it('serializes zero values and explicit clears through an unchanged custom bar', () => {
    const { body } = render(TabsCssObjectFixtures, { props: { initialPhase: 1 } });
    const panel = body.match(/<div(?=[^>]*\brole="tabpanel")(?=[^>]*\bdata-tabs-key="0")[^>]*>/)?.[0];

    expect(body).toContain('margin-block-start:0');
    expect(body).toContain('padding-top:0;--tabs-header:provider');
    expect(panel).toContain('font-weight:680');
    expect(body).not.toContain('margin-bottom:9px;');
    expect(panel).not.toContain('padding-inline-start:10px;');
    expect(body).not.toContain('[object Object]');
  });
});
