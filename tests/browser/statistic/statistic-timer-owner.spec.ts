import registry from '../../porting-registry';
import reference from '../../reference/ant-design-statistic-timer-owner-reference.json'
  with { type: 'json' };
import { expect, test } from '../test';
import { freezeTimerOwnerClock, observeTimerOwner } from './statistic-timer-owner-driver';

test.use({ locale: reference.reference.locale, timezoneId: reference.reference.timeZone });

/** Replacing a deadline or unmounting the timer cancels the finish for that old run in Svelte. */
function withoutCanceledFinish(frame: (typeof reference.cases)[number]['expired']) {
  const events = frame.events.filter(([name, revision]) => name !== 'finish' || revision !== 0);
  return { ...frame, events };
}

for (const { profile, initial, expired, settled } of reference.cases) {
  test(`Statistic.Timer completes the current deadline in ${profile}`, async ({ page }) => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version, revision: registry.upstream.revision, repeat: 2
    });
    const retiresRun = profile === 'retarget' || profile === 'unmount';
    const expected = {
      initial,
      expired: retiresRun ? withoutCanceledFinish(expired) : expired,
      settled: retiresRun ? withoutCanceledFinish(settled) : settled
    };
    await freezeTimerOwnerClock(page);
    await page.goto(`/?fixture=statistic-timer-owner&profile=${profile}`);

    expect(await observeTimerOwner(page)).toEqual(expected);
  });
}
