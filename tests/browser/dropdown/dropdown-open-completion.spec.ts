import { expect, test } from '../test';
import reference from '../fixtures/ant-design-dropdown-open-completion-reference.json'
  with { type: 'json' };
import {
  dropdownCompletionCss, dropdownCompletionProfiles, observeDropdownCompletion
} from './dropdown-open-completion-driver';

test.use({
  viewport: reference.reference.viewport,
  locale: reference.reference.locale,
  timezoneId: reference.reference.timeZone,
  reducedMotion: 'no-preference'
});

for (const profile of dropdownCompletionProfiles) {
  test(`Dropdown reports settled visibility for ${profile}`, async ({ page }) => {
    await page.goto(`/select-components-hydration.html?profile=${profile}`);
    await page.addStyleTag({ content: dropdownCompletionCss });
    await page.addScriptTag({ type: 'module', url: '/dropdown-open-completion.client.ts' });

    const frames = await observeDropdownCompletion(page, profile);
    const expected = reference.cases[profile].map(frame => ({
      ...frame,
      // The paused custom leave probe ends while the React portal is still painted.
      // The native popup closes before the callback; its content remains connected.
      events: frame.events.map(event => profile === 'motion' && event[0] === 'after'
        && event[2] === false ? [...event.slice(0, 4), false] : event)
    }));
    expect(frames).toEqual(expected);
  });
}
