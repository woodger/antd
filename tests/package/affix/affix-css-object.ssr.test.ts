import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import AffixCssObjectFixtures from '../../browser/fixtures/AffixCssObjectFixtures.svelte';

describe('packaged Affix CSS objects', () => {
  it('renders local CSS over provider defaults on the outer node without resolving its target', () => {
    const { body } = render(AffixCssObjectFixtures, { props: { probeSSR: true } });

    expect(body).toContain('opacity:0.8;outline-offset:9px;--affix-provider:shared;--affix-local:local');
    expect(body).not.toContain('position:fixed');
    expect(body).not.toContain('[object Object]');
  });

  it('clears provider declarations and retains zero opacity on the server', () => {
    const { body } = render(AffixCssObjectFixtures, {
      props: { initialPhase: 1, probeSSR: true }
    });
    const root = body.match(/<div(?=[^>]*\bid="affix-object-root")[^>]*>/)?.[0];

    expect(root).toContain('style="opacity:0"');
    expect(body).not.toContain('--affix-provider:');
    expect(body).not.toContain('outline-offset:6px');
  });
});
