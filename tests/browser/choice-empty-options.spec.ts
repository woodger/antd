import registry from '../porting-registry';
import reference from '../reference/ant-design-choice-empty-options-reference.json'
  with { type: 'json' };
import { expect, test } from './test';
import {
  actOnEmptyOptions, choiceFamilies, emptyOptionsCases, readEmptyOptions, type EmptyOptionsProfile
} from './choice-empty-options-driver';

type Frame = Awaited<ReturnType<typeof readEmptyOptions>> & { step: string };

const { viewport, locale, timeZone } = reference.reference;
test.use({ viewport, locale, timezoneId: timeZone });

for (const family of choiceFamilies) {
  for (const [profile, { steps }] of Object.entries(emptyOptionsCases)) {
    test(`${family} handles empty options in ${profile}`, async ({ page }) => {
      expect(reference.reference).toMatchObject({
        version: registry.upstream.version, revision: registry.upstream.revision, repeat: 2
      });
      const frames: readonly Frame[] = reference.cases[family][profile as EmptyOptionsProfile];
      expect(frames.map(frame => frame.step)).toEqual(steps);

      const params = new URLSearchParams({ family, profile });
      await page.goto(`/select-components-hydration.html?${params}`);
      await page.addScriptTag({ type: 'module', url: '/choice-empty-options.client.ts' });

      for (const [index, step] of steps.entries()) {
        await test.step(step, async () => {
          await actOnEmptyOptions(page, step);
          const { step: _step, ...frame } = frames[index];
          if (family === 'TreeSelect' && profile === 'pendingMultipleBlur' && step !== 'type:be') {
            // Without a focus destination the native editor checks for detachment before reset.
            const start = [['search', 'be'], ['open', true]];
            expect(frame.events).toEqual([...start, ['search', ''], ['blur']]);
            await expect.poll(() => readEmptyOptions(page)).toEqual({
              ...frame, events: [...start, ['blur'], ['search', '']]
            });
          }
          else {
            await expect.poll(() => readEmptyOptions(page)).toEqual(frame);
          }
          if (family === 'Cascader' && step === 'message') {
            const row = page.getByRole('menuitemcheckbox', { name: 'No matches', exact: true });
            await expect(row).toHaveAttribute('aria-disabled', 'true');
          }
        });
      }
    });
  }
}
