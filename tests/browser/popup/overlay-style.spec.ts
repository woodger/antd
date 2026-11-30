import { test, expect } from '../test';
import reference from '../fixtures/ant-design-overlay-style-reference.json' with { type: 'json' };

/** Samples authored declarations together with visible state and active trigger. */
function readOverlay({ kind, slots }: { kind: string; slots: typeof reference.slots }) {
  const prefix = '.ant-' + kind;
  const shell = kind === 'popconfirm' ? '.ant-popover' : prefix;
  const popup = document.querySelector<HTMLElement>(shell);
  const nodes: Record<string, HTMLElement | null | undefined> = {
    root: popup,
    container: popup?.querySelector(shell + '-container'),
    arrow: popup?.querySelector(shell + '-arrow'),
    title: popup?.querySelector(prefix + '-title'),
    content: popup?.querySelector(prefix + (kind === 'popconfirm' ? '-description' : '-content')),
    icon: popup?.querySelector(prefix + '-message-icon')
  };
  const declarations = Object.fromEntries(Object.entries(slots).map(([name, keys]) => {
    const node = nodes[name];
    if (!node) return [name, null];

    const values = keys.map(key => [key, node.style.getPropertyValue(key)]);
    return [name, Object.fromEntries(values.filter(([, value]) => value !== ''))];
  }));
  const trigger = document.getElementById('styled-trigger');

  return {
    declarations,
    text: nodes.title?.textContent ?? nodes.container?.textContent,
    focus: document.activeElement === trigger,
    localStyle: trigger?.style.getPropertyValue('--popup-local-style'),
    hidden: popup ? popup.hidden || getComputedStyle(popup).display === 'none' : undefined
  };
}

test.use({ viewport: reference.reference.viewport, reducedMotion: 'reduce' });

for (const { kind, fresh, views } of reference.cases) {
  test(`${kind} CSS objects follow the source closed cache with fresh=${fresh}`, async ({ page }) => {
    await page.goto(`/?fixture=overlay-style&kind=${kind}&fresh=${fresh}`);
    const phase = page.getByLabel('Overlay style phase', { exact: true });
    const trigger = page.getByRole('button', { name: 'Overlay trigger', exact: true });
    await trigger.focus();
    const before = await trigger.elementHandle();

    for (const [index, view] of views.entries()) {
      if (index > 0) await phase.selectOption(String(index));

      await expect.poll(() => page.evaluate(readOverlay, { kind, slots: reference.slots }))
        .toEqual(reference.views[view]);
      expect(await trigger.evaluate((node, previous) => node === previous, before)).toBe(true);
    }
    expect(await trigger.evaluate(node => node.parentElement?.style
      .getPropertyValue('--popup-local-style'))).toBe('local-prop');
    await before?.dispose();
  });
}
