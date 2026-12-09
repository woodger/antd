import observation from '../../reference/ant-design-submenu-gesture-container-observation.json'
  with { type: 'json' };
import {
  changeSubmenuTarget, performSubmenuGesture, prepareSubmenuGesture,
  readSubmenuGesture, readSubmenuGestureEvents, submenuGestureProfiles,
  type SubmenuGestureProfile
} from './submenu-gesture-container-driver';
import { expect, test } from '../test';

test.use({
  viewport: observation.reference.viewport,
  locale: observation.reference.locale,
  timezoneId: observation.reference.timeZone,
  reducedMotion: 'reduce'
});

/** Сопоставляет сигналы раскрытия с нативной границей ветки и таймером закрытия. */
function expectedEvents(profile: SubmenuGestureProfile, events: readonly unknown[][]) {
  if (profile.action === 'leave' && profile.trigger !== 'click') {
    // В React pointerleave и mouseleave отправляют два запроса закрытия.
    const leave = events.filter(event => event[0] === 'leave');
    const request = events.find(event => event[0] === 'open');
    return request ? [...leave, request] : leave;
  }
  if (profile.action === 'child') {
    // Заголовок покинут, но указатель остаётся в логической ветке подменю.
    return events.filter(event => event[0] !== 'open');
  }
  return events;
}

for (const { id, stationary, retargeted } of observation.cases) {
  const profile = submenuGestureProfiles.find(sample => sample.id === id);
  if (!profile) throw new Error(`Unknown submenu gesture ${id}`);

  for (const move of [false, true]) {
    const target = move ? 'after the destination changes' : 'at its current host';
    test(`${id} updates an open submenu ${target}`, async ({ page }) => {
      const query = new URLSearchParams({ fixture: 'submenu-gesture-container', sample: id });
      await page.goto('/?' + query);

      const panel = page.locator('.submenu-gesture-panel:popover-open');
      const { title, item, nodes } = await prepareSubmenuGesture(page, panel, profile);
      try {
        const source = move ? retargeted : stationary;
        const initialEvents = await readSubmenuGestureEvents(page);
        await expect.poll(() => readSubmenuGesture(page, nodes)).toEqual(source.before);
        if (move) {
          await changeSubmenuTarget(page, profile);
          await expect.poll(() => readSubmenuGesture(page, nodes)).toEqual(source.before);
          await expect.poll(() => readSubmenuGestureEvents(page)).toEqual(initialEvents);
        }

        await performSubmenuGesture(page, title, item, profile);

        // Открытие клавиатурой переводит фокус на первый пункт и после смены контейнера.
        const focus = profile.action === 'keyboard' ? 'Alpha' : source.after.focus;
        await expect(panel).toHaveCount(1);
        await expect.poll(() => readSubmenuGesture(page, nodes)).toEqual({ ...source.after, focus });
        await expect.poll(() => readSubmenuGestureEvents(page)).toEqual([
          ...initialEvents, ...expectedEvents(profile, source.events)
        ]);
        if (move && profile.owner === 'enter') {
          await expect(page.locator('#submenu-host-one')).toHaveCount(0);
        }
      }
      finally {
        await nodes.panel.dispose();
        await nodes.item.dispose();
        await nodes.draft.dispose();
      }
    });
  }
}
