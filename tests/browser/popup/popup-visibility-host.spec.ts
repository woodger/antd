import observation from '../../reference/ant-design-popup-visibility-host-observation.json'
  with { type: 'json' };
import { expect, test } from '../test';
import {
  armEllipsisRequest,
  captureEllipsisRequestNodes,
  ellipsisRequestIds,
  ellipsisRequestPanelClass,
  openEllipsisRequest,
  performEllipsisRequest,
  readEllipsisRequest,
  releaseEllipsisRequestNodes
} from '../typography/typography-tooltip-request-host-driver';
import { popupVisibilityHostProfiles } from './popup-visibility-host-profiles';

test.use({
  viewport: observation.reference.viewport,
  locale: observation.reference.locale,
  timezoneId: observation.reference.timeZone,
  reducedMotion: 'reduce'
});

type Request = (typeof observation.cases)[number]['requests'][number];
type Profile = (typeof popupVisibilityHostProfiles)[number];

/** Учитывает скрытое содержимое Svelte до первого подключения к внешнему контейнеру. */
function nativeBefore(request: Request, profile: Profile, index: number) {
  if (profile.phase !== 'lazy') return request.before;

  return {
    ...request.before,
    panel: {
      host: null,
      visible: false,
      same: true,
      sameDraft: true,
      selection: [1, 5],
      value: index === 0 ? 'Edited draft' : 'Another draft'
    }
  };
}

type NativeFrame = ReturnType<typeof nativeBefore>;

/** Сопоставляет перемещение нативной панели с результатом пересоздания портала React. */
function nativeAfter(request: Request, profile: Profile, before: NativeFrame) {
  const { after } = request;
  const previous = before.panel;
  const next = after.panel;
  if (profile.phase === 'lazy') return { ...after, panel: previous };
  if ('resolvedHost' in request && previous) {
    return { ...after, panel: { ...previous, host: request.resolvedHost } };
  }
  if (!next || !previous || next.same) return after;

  const formerHostRemains = previous.host === ellipsisRequestIds.first
    ? after.firstHost : profile.host === 'passive';
  const keepDraftFocus = before.focus === 'draft' && after.focus === 'other' && formerHostRemains;
  return {
    ...after,
    focus: keepDraftFocus ? 'draft' : after.focus,
    panel: { ...next, same: true, value: previous.value, selection: previous.selection, sameDraft: true }
  };
}

for (const sample of observation.cases) {
  const profile = popupVisibilityHostProfiles.find(candidate => candidate.id === sample.profile.id);
  if (!profile) throw new Error('Unknown popup visibility profile ' + sample.profile.id);

  test(profile.id + ' resolves the popup host after a visibility request', async ({ page }) => {
    const query = new URLSearchParams({ fixture: 'popup-visibility-host', case: profile.id });
    await page.goto('/?' + query);
    await openEllipsisRequest(page, profile);

    for (const [index, request] of sample.requests.entries()) {
      const before = nativeBefore(request, profile, index);
      const nodes = await captureEllipsisRequestNodes(page, profile, index);
      const lookup = page.locator('#' + ellipsisRequestIds.resolvedHost);
      try {
        await expect.poll(() => readEllipsisRequest(page, nodes)).toEqual(before);
        await armEllipsisRequest(page, profile, index);
        await expect.poll(() => readEllipsisRequest(page, nodes)).toEqual(before);
        if (profile.destroyed) await lookup.evaluate(output => output.replaceChildren());

        await performEllipsisRequest(page, profile.action, before.events.length);
        const after = nativeAfter(request, profile, before);
        await expect.poll(() => readEllipsisRequest(page, nodes)).toEqual(after);

        if (profile.phase === 'lazy') {
          await expect(lookup).toBeEmpty();
        }
        if (profile.destroyed && 'resolvedHost' in request) {
          await expect(lookup).toHaveText(request.resolvedHost);
          const shell = page.locator('#' + request.resolvedHost + ' .' + ellipsisRequestPanelClass);
          await expect(shell).toBeAttached();
          await expect(shell).toBeHidden();
        }
      }
      finally {
        await releaseEllipsisRequestNodes(nodes);
      }
    }
  });
}
