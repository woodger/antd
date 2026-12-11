import observation from '../../reference/ant-design-typography-tooltip-request-host-observation.json'
  with { type: 'json' };
import { expect, test } from '../test';
import {
  armEllipsisRequest,
  captureEllipsisRequestNodes,
  ellipsisRequestIds,
  ellipsisRequestProfiles,
  openEllipsisRequest,
  performEllipsisRequest,
  readEllipsisRequest,
  releaseEllipsisRequestNodes
} from './typography-tooltip-request-host-driver';

test.use({
  viewport: observation.reference.viewport,
  locale: observation.reference.locale,
  timezoneId: observation.reference.timeZone,
  reducedMotion: 'reduce'
});

type Request = (typeof observation.cases)[number]['requests'][number];
type Profile = (typeof ellipsisRequestProfiles)[number];

/** Сопоставляет перемещение нативной панели с результатом пересоздания портала React. */
function nativeAfter(request: Request, profile: Profile) {
  const { before, after } = request;
  const previous = before.panel;
  const next = after.panel;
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
  const profile = ellipsisRequestProfiles.find(candidate => candidate.id === sample.profile.id);
  if (!profile) throw new Error('Unknown ellipsis request profile ' + sample.profile.id);

  test(profile.id + ' resolves the ellipsis tooltip host after a visibility request', async ({ page }) => {
    const query = new URLSearchParams({ fixture: 'typography-tooltip-request-host', case: profile.id });
    await page.goto('/?' + query);
    await openEllipsisRequest(page, profile);

    for (const [index, request] of sample.requests.entries()) {
      const nodes = await captureEllipsisRequestNodes(page, profile, index);
      try {
        await expect.poll(() => readEllipsisRequest(page, nodes)).toEqual(request.before);
        await armEllipsisRequest(page, profile, index);
        await expect.poll(() => readEllipsisRequest(page, nodes)).toEqual(request.before);

        await performEllipsisRequest(page, profile.action, request.before.events.length);
        await expect.poll(async () => {
          const current = await readEllipsisRequest(page, nodes);
          if (profile.accept === 'close' && !current.panel?.visible) {
            return { ...current, panel: null };
          }
          return current;
        }).toEqual(nativeAfter(request, profile));

        if (profile.phase === 'lazy') {
          await expect(page.locator('#' + ellipsisRequestIds.resolvedHost)).toBeEmpty();
        }
        if (profile.accept === 'unmount') {
          if (!nodes.panel) throw new Error('Missing initial ellipsis panel');
          expect(await nodes.panel.evaluate(node => node.isConnected)).toBe(false);
        }
      }
      finally {
        await releaseEllipsisRequestNodes(nodes);
      }
    }
  });
}
