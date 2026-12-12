import reference from '../../reference/ant-design-form-validation-merge-reference.json'
  with { type: 'json' };
import registry from '../../porting-registry';
import { expect, test } from '../test';
import {
  formMergeValidationCases, observeFormMergeValidation
} from './form-validation-merge-driver';

const { viewport, locale, timeZone } = reference.reference;
test.use({ viewport, locale, timezoneId: timeZone });

const sourceCases = new Map(Object.entries(reference.cases));

/** Preserves the native stale snapshot rule when a merge changes the model. */
function expectedTrace(id: string) {
  const trace = sourceCases.get(id);
  if (!trace) {
    throw new Error(`Missing React merge validation profile ${id}`);
  }

  if (id !== 'changed-peer-check') {
    return trace;
  }

  expect(trace.settled.outcome).toEqual({ kind: 'validated', values: trace.merged.values });
  return {
    ...trace,
    settled: {
      ...trace.settled,
      outcome: { kind: 'invalid', values: trace.started.values, outOfDate: true, errors: [] }
    }
  };
}

for (const profile of formMergeValidationCases) {
  test(`Form settles a pending validation after ${profile.id}`, async ({ page }) => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version, revision: registry.upstream.revision, repeat: 2
    });
    await page.goto(`/select-components-hydration.html?profile=${profile.id}`);
    await page.addScriptTag({ type: 'module', url: '/form-validation-merge.client.ts' });

    expect(await observeFormMergeValidation(page)).toEqual(expectedTrace(profile.id));
  });
}
