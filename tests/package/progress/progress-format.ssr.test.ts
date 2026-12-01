import type { ProgressContent } from '@woodger/antd';
import { render } from 'svelte/server';
import { expect, expectTypeOf, it } from 'vitest';
import Fixture from '../../browser/fixtures/ProgressFormatFixtures.svelte';
import reference from '../../browser/fixtures/ant-design-progress-format-reference.json'
  with { type: 'json' };

it.each(reference.settings.profiles)('exposes accessible progress and renders %s safely', profile => {
  expectTypeOf<readonly ProgressContent[]>().toExtend<ProgressContent>();

  const { body } = render(Fixture, { props: { profile, initialPhase: 1 } });

  expect(body).toContain('aria-valuetext="37%"');
  if (profile === 'micro') {
    expect(body).not.toContain('data-probe-number');
  }
  else {
    expect(body).toMatch(/<b data-probe-number[^>]*>37<\/b>/);
  }
});
