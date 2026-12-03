import { render } from 'svelte/server';
import { expect, it } from 'vitest';
import StepsInlineTooltipFixture from '../../browser/fixtures/StepsInlineTooltipFixture.svelte';

it('renders the Inline Steps row field once on the server', () => {
  const { body } = render(StepsInlineTooltipFixture);

  expect(body).toContain('Inline stage');
  expect(body.match(/data-step-tooltip-draft/g)).toHaveLength(1);
});
