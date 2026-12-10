import observation from '../../reference/ant-design-dropdown-visibility-host-observation.json'
  with { type: 'json' };
import type { Page } from '@playwright/test';
import {
  disposeDropdownHost, dropdownVisibilityProfiles, prepareDropdownHost, readDropdownHost,
  useDropdownHost
} from './dropdown-visibility-host-driver';
import { expect, test } from '../test';

test.use({
  viewport: observation.reference.viewport,
  locale: observation.reference.locale,
  timezoneId: observation.reference.timeZone,
  reducedMotion: 'reduce'
});

/** Reads the live node independently of the React recorder's last getter result. */
async function nativeFrame(page: Page, elements: Awaited<ReturnType<typeof prepareDropdownHost>>) {
  const { resolvedHost: _resolvedHost, ...frame } = await readDropdownHost(page, elements);
  return frame;
}

for (const { id, initial, stages } of observation.cases) {
  const profile = dropdownVisibilityProfiles.find(candidate => candidate.id === id);
  if (!profile) throw new Error('Unknown Dropdown visibility profile ' + id);

  test(id + ' follows Dropdown visibility and host updates', async ({ page }) => {
    const query = new URLSearchParams({ fixture: 'dropdown-visibility-host', sample: id });
    await page.goto('/?' + query);

    const elements = await prepareDropdownHost(page, profile);
    const events: unknown[][] = [...initial.events];
    let sourceEventCount = initial.events.length;
    try {
      const { resolvedHost: _resolvedHost, ...initialPanel } = initial;
      await expect.poll(() => nativeFrame(page, elements)).toEqual(initialPanel);
      for (const { step, frame } of stages) {
        const action = profile.steps.find(candidate => candidate === step);
        if (!action) throw new Error('Unknown Dropdown action ' + step);
        await useDropdownHost(page, action);

        const sourceEvents = frame.events.slice(sourceEventCount);
        sourceEventCount = frame.events.length;
        // The native popup delivers one Escape request through its active layer.
        if (action === 'escape' && sourceEvents.length === 2) {
          expect(sourceEvents).toEqual([['open', false, 'trigger'], ['open', false, 'trigger']]);
          events.push(sourceEvents[0]);
        }
        else events.push(...sourceEvents);

        const { resolvedHost, ...panel } = frame;
        // A native portal retains the draft even when React recreates or removes its hidden node.
        const retained = frame.originalTrigger && (frame.host ?? resolvedHost);
        await expect.poll(() => nativeFrame(page, elements), { message: step }).toEqual({
          ...panel,
          host: retained || null,
          samePanel: Boolean(retained),
          draft: retained ? initial.draft : null,
          events
        });
      }
    }
    finally {
      await disposeDropdownHost(elements);
    }
  });
}
