import registry from '../../porting-registry';
import reference from '../../reference/ant-design-selection-icon-prefix.json' with { type: 'json' };
import { expect, test } from '../test';
import {
  iconPrefixProfiles, observeSelectionIcons, type readSelectionIcons
} from './selection-icon-prefix-driver';

const { viewport, locale, timeZone: timezoneId } = reference.reference;
test.use({ viewport, locale, timezoneId });

/** Compares the public glyph and animation classes of both SVG and span-based icon renderers. */
function iconContracts(fields: Awaited<ReturnType<typeof readSelectionIcons>>) {
  return Object.fromEntries(Object.entries(fields).map(([field, icons]) => [field,
    icons.map(icon => ({
      name: icon.name,
      classes: icon.classes.filter(className => !/^(svelte-|s-)/.test(className)),
      animation: icon.animation,
      duration: icon.duration
    })).sort((first, second) => (first.name ?? '').localeCompare(second.name ?? ''))
  ]));
}

for (const profile of iconPrefixProfiles) {
  test(`selection icons inherit and update their own namespace with ${profile.id}`, async ({ page }) => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version, revision: registry.upstream.revision
    });
    await page.goto(`/?fixture=selection-icon-prefix&profile=${profile.id}`);
    const authored = page.locator('#authored .authored-icon');
    const originalClass = await authored.getAttribute('class');

    const frames = await observeSelectionIcons(page, profile.componentPrefix);

    const expected = reference.cases[profile.id];
    for (const frame of ['initial', 'opened', 'updated'] as const) {
      expect(iconContracts(frames[frame]), frame).toEqual(iconContracts(expected[frame]));
      for (const field of ['outside', 'loading', 'inherit', 'override', 'reset'] as const) {
        expect(frames[frame][field]?.[0]?.verticalAlign, `${frame} ${field}`)
          .toBe(expected[frame][field][0]?.verticalAlign);
      }
    }
    expect(frames.focusKept).toBe(expected.focusKept);
    expect(frames.optionKept).toBe(expected.optionKept);
    expect(await authored.getAttribute('class')).toBe(originalClass);
    const loadingIcons = page.locator('#outside .anticon-spin, #loading .moved-spin, #override .local-spin');
    await expect(loadingIcons).toHaveCount(3);
    expect(await loadingIcons.evaluateAll(icons => icons.every(icon => icon.getAnimations()
      .some(animation => animation instanceof CSSAnimation && animation.animationName === 'loadingCircle'))))
      .toBe(true);
  });
}
