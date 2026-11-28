import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import registry from '../../porting-registry';
import GridBreakpointHookFixture from '../../browser/fixtures/GridBreakpointHookFixture.svelte';
import reference from '../../browser/fixtures/ant-design-grid-breakpoint-hook-reference.json';

describe('Grid.useBreakpoint package SSR', () => {
  it('pins the measurement to the official archive', () => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version,
      revision: registry.upstream.revision,
      archiveSha256: registry.upstream.archiveSha256,
      source: 'package/dist/antd.min.js'
    });
  });

  it('renders empty breakpoint maps in default and themed scopes before browser access', () => {
    const { body } = render(GridBreakpointHookFixture, { props: { shifted: true } });

    const outputs = [...body.matchAll(/<output\b[^>]*>([\s\S]*?)<\/output>/g)];
    const empty = JSON.stringify(reference.ssr.screens);

    expect(outputs).toHaveLength(4);
    for (const [markup, content] of outputs) {
      expect(markup).toContain('data-md="pending"');
      expect(content.replace(/<!--[\s\S]*?-->/g, '')).toBe(empty);
    }
  });

  it('rejects invalid thresholds before connecting to matchMedia', () => {
    const initialTheme = { token: reference.ssr.invalidToken };

    expect(() => render(GridBreakpointHookFixture, { props: { initialTheme } }).body)
      .toThrow(reference.ssr.invalidThemeError);
  });
});
