import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import FormItemResetFixtures from '../../browser/fixtures/FormItemResetFixtures.svelte';

describe('FormItem reset callbacks in package SSR', () => {
  it('renders the initial editors and keeps reset handlers out of the generated HTML', () => {
    const { body } = render(FormItemResetFixtures);

    expect(body).toContain('value="Alpha"');
    expect(body).toContain('value="Beta"');
    expect(body).toContain('value="Child"');
    expect(body).toContain('id="reset-observer"');
    expect(body).not.toMatch(/\bon[Rr]eset=/);
    expect(body).not.toContain('errorCounts');
  });
});
