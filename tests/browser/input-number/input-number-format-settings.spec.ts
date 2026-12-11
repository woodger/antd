import reference from '../../reference/ant-design-input-number-format-settings-reference.json'
  with { type: 'json' };
import registry from '../../porting-registry';
import { expect, test } from '../test';
import {
  inputNumberFormatProfiles, observeInputNumberFormat
} from './input-number-format-settings-driver';

const { viewport, locale, timeZone } = reference.reference;
test.use({ viewport, locale, timezoneId: timeZone });

type Trace = Awaited<ReturnType<typeof observeInputNumberFormat>>;
const sourceCases: Record<string, Trace> = reference.cases;

/** Keeps native numeric FormData and the accepted empty value during a simultaneous format change. */
function expectedTrace(id: string) {
  const trace = sourceCases[id];
  const frames = trace.frames.map(frame => {
    expect(frame.submitted).toBe(frame.text);
    const submitted = frame.committed ?? '';
    if (id === 'clear-and-format' && frame.action === 'clear') {
      // React has accepted null, but its precision effect has formatted the former value.
      expect(frame).toMatchObject({ committed: null, text: '6.00' });
      return { ...frame, text: '', submitted, caret: [0, 0] };
    }
    return { ...frame, submitted };
  });
  return { ...trace, frames };
}

for (const profile of inputNumberFormatProfiles) {
  test(`InputNumber reconfigures formatting for ${profile.id}`, async ({ page }) => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version, revision: registry.upstream.revision, repeat: 2
    });
    await page.goto(`/select-components-hydration.html?profile=${profile.id}`);
    await page.addScriptTag({ type: 'module', url: '/input-number-format-settings.client.ts' });

    expect(await observeInputNumberFormat(page, profile)).toEqual(expectedTrace(profile.id));
  });
}
