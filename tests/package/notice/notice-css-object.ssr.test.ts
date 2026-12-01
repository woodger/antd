import { render } from 'svelte/server';
import { expect, it } from 'vitest';
import messageCase from '../../browser/fixtures/ant-design-message-css-object-reference.json';
import notificationCase from '../../browser/fixtures/ant-design-notification-css-object-reference.json';
import NoticeCssObjectFixtures from '../../browser/fixtures/NoticeCssObjectFixtures.svelte';
import registry from '../../porting-registry';

for (const [kind, source] of [['message', messageCase], ['notification', notificationCase]] as const) {
  it(`serializes ${kind} CSS objects on the surface, list, and entry in SSR`, () => {
    expect(source.reference).toMatchObject({
      version: registry.upstream.version,
      revision: registry.upstream.revision,
      captures: 2
    });
    const { body } = render(NoticeCssObjectFixtures, { props: { kind } });

    const list = body.match(/<div[^>]*class="[^"]*\bprobe-list\b[^"]*"[^>]*>/)?.[0];
    const entry = body.match(/<div[^>]*class="[^"]*\bprobe-root\b[^"]*"[^>]*>/)?.[0];
    expect(list).toContain('opacity:0.95');
    expect(list).toContain('--probe-list:holder');
    expect(entry).toContain('--probe-root:local');
    expect(entry).toContain('--probe-provider-style:plain');
    expect(entry).toContain('margin-block-end:0');
    expect(body).toContain('--probe-surface-phase:0');
    expect(body).not.toContain('[object Object]');
  });
}
