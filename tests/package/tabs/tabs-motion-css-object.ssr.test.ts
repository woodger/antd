import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import TabsMotionCssObjectFixtures from '../../browser/fixtures/TabsMotionCssObjectFixtures.svelte';

describe('packaged Tabs CSS motion objects', () => {
  it('applies steady eventProps to the active panel and leaves prepare for the browser', () => {
    const { body } = render(TabsMotionCssObjectFixtures);
    const panel = body.match(
      /<div(?=[^>]*\brole="tabpanel")(?=[^>]*\bdata-tabs-key="alpha")[^>]*>/
    )?.[0];

    expect(panel).toContain('border-top-width:7px;opacity:0.9;letter-spacing:0');
    expect(panel).toContain('color:rgb(20, 30, 40);--tabs-pane-event:rest');
    expect(panel).not.toContain('padding-left:17px');
    expect(body).not.toContain('[object Object]');
    expect(body).not.toContain('tabs-object-motion-enter-prepare');
  });
});
