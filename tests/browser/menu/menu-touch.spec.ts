import reference from '../../reference/ant-design-menu-touch-reference.json' with { type: 'json' };
import registry from '../../porting-registry';
import { expect, test } from '../test';
import { menuTouchProfiles, observeMenuTouch, pauseMenuTouchClock } from './menu-touch-driver';

const { viewport, locale, timeZone } = reference.reference;
test.use({ viewport, locale, timezoneId: timeZone, hasTouch: true });

/** Keeps the upstream observations and checks native behavior for the recorded touch defects. */
function expectedFrames(id: (typeof menuTouchProfiles)[number]['id']) {
  const frames = reference.cases[id];
  if (id === 'nested-hover') {
    const [initial, , , selected, outside] = reference.cases[id];
    expect(selected.visible).toContain('Nested leaf');
    expect(selected.events.slice(-3)).toEqual([
      ['click', 'nested-leaf'], ['open', []], ['open', ['nested']]
    ]);
    expect(outside.events.slice(-1)).toEqual([['open', []]]);
    const closed = { ...selected, visible: initial.visible, events: selected.events.slice(0, -1) };
    return [...frames.slice(0, 3), closed, closed];
  }
  if (id === 'dropdown-hover') {
    const closed = reference.cases[id][3];
    expect(closed.visible).toEqual(['Leaf', 'Nested']);
    expect(closed.events.slice(-4)).toEqual([
      ['click', 'leaf'], ['dropdown', false, 'menu'], ['open', []], ['open', ['branch']]
    ]);
    return [...frames.slice(0, -1), { ...closed, visible: [], events: closed.events.slice(0, -1) }];
  }
  if (id === 'mouse-after-touch') {
    const [, opened, , outside, hovered] = reference.cases[id];
    expect(hovered).toEqual(outside);
    return [...frames.slice(0, -1), { ...opened, events: [...hovered.events, ['open', ['branch']]] }];
  }
  return frames;
}

for (const profile of menuTouchProfiles) {
  test(`${profile.id} uses the configured submenu action`, async ({ page }) => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version,
      revision: registry.upstream.revision,
      repeat: 2
    });
    await page.goto(`/select-components-hydration.html?profile=${profile.id}`);
    await pauseMenuTouchClock(page);
    await page.addScriptTag({ type: 'module', url: '/menu-touch.client.ts' });

    expect(await observeMenuTouch(page, profile)).toEqual(expectedFrames(profile.id));
  });
}
