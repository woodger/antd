import reference from '../../reference/ant-design-menu-outside-press-reference.json'
  with { type: 'json' };
import registry from '../../porting-registry';
import { pauseOutsidePressClock } from '../popup/overlay-outside-press-driver';
import { expect, test } from '../test';
import {
  menuOutsideProfiles, observeMenuOutsidePress, type MenuOutsideProfile
} from './menu-outside-press-driver';

const { viewport, locale, timeZone } = reference.reference;
test.use({ viewport, locale, timezoneId: timeZone, hasTouch: true });

type Frame = Awaited<ReturnType<typeof observeMenuOutsidePress>>[number];
const sourceFrames: Record<string, Frame[]> = reference.cases;

/** Accounts for native Tooltip focus retention and the lifetime of closed Dropdown branches. */
function expectedFrames(profile: MenuOutsideProfile) {
  const frames = sourceFrames[profile.id];
  if (profile.peer === 'neighbors') {
    expect(frames.some(frame => frame.focus === 'menu-press-peer')).toBe(true);
    return frames.map(frame => frame.focus === 'menu-press-peer' ? { ...frame, focus: '' } : frame);
  }
  if (profile.id === 'dropdown-accept') {
    expect(frames[1]).toMatchObject({ dropdownVisible: false, visible: ['parent', 'child'] });
    return frames.map((frame, index) => index === 0 ? frame : {
      ...frame,
      visible: [],
      events: [['dropdown', false, 'trigger']]
    });
  }
  return frames;
}

for (const profile of menuOutsideProfiles) {
  test(`Menu outside press and hover for ${profile.id}`, async ({ page }) => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version, revision: registry.upstream.revision, repeat: 2
    });
    await page.goto(`/select-components-hydration.html?profile=${profile.id}`);
    await pauseOutsidePressClock(page);
    await page.addScriptTag({ type: 'module', url: '/menu-outside-press.client.ts' });

    expect(await observeMenuOutsidePress(page, profile)).toEqual(expectedFrames(profile));
  });
}
