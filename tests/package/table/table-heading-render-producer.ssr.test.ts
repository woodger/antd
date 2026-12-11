import { render } from 'svelte/server';
import { expect, it } from 'vitest';
import Fixture from '../../browser/fixtures/TableHeadingRenderProducerFixture.svelte';

it('renders computed group and leaf titles, inactive icons, and a numeric cell title on the server', () => {
  const { body } = render(Fixture);
  const markup = body.replace(/<!--[\s\S]*?-->/g, '');
  const [, score] = markup.match(/<th\b[^>]*id="producer-score-heading"[^>]*>([\s\S]*?)<\/th>/) ?? [];

  expect(markup).toMatch(/id="producer-group-heading"[^>]*>[\s\S]*?>Group -\/-<\/div>/);
  expect(markup).toMatch(/id="producer-zero-heading"[^>]*title="0"[^>]*>[\s\S]*?>0<\/div>/);
  expect(score).toContain('<strong data-produced-heading-label="">Score</strong> -/-');
  expect(score).toMatch(/data-ant-table-part="sorter"[^>]*>\s*0<\/span>/);
  expect(score).toMatch(/ant-table-filter-trigger[^>]*>[\s\S]*?<span[^>]*>0<\/span>/);
  expect(score).toContain('aria-label="Heading draft"');
  expect(markup).toMatch(/<output[^>]*data-heading-producer-events[^>]*>\[\]<\/output>/);
});
