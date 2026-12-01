import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import ListyCssObjects from '../../browser/fixtures/ListyCssObjects.svelte';

describe('Listy public CSS object styles in SSR', () => {
  it.each(['raw', 'virtual'])('renders merged %s styles before measurement', profile => {
    const { body } = render(ListyCssObjects, { props: { profile } });
    const height = profile === 'raw' ? /max-height:144px/ : /position:relative/;
    const root = /class="[^"]*\bprobe-listy\b[^"]*" style="([^"]*)"/.exec(body)?.[1];

    expect(root).toMatch(height);
    expect(root).toContain('color:rgb(110, 35, 120)');
    expect(root).toContain('--probe-provider:1');
    expect(body).toContain('--probe-item:local');
    expect(body).toContain('--probe-header:local');
    expect(body).not.toContain('ant-listy-group-header-fixed');
  });
});
