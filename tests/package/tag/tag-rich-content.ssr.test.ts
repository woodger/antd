import { describe, expect, it } from 'vitest';
import { tagRichContentProfiles } from '../../browser/tag/tag-rich-content-driver';
import { renderTagRichContent } from '../../browser/fixtures/tag-rich-content.server';

describe('Tag composed content in the public package', () => {
  it.each(tagRichContentProfiles)('renders the authored parts before hydration for $id', profile => {
    const { body } = renderTagRichContent(profile);

    expect(body).toContain('<strong data-tag-content-part="tag-label">ready</strong>');
    expect(body).toContain('<i data-tag-content-part="tag-icon">pending</i>');
    expect(body).toContain('<em data-tag-content-part="close">later</em>');
    expect(body).toContain('<strong data-tag-content-part="check-label">watch</strong>');
    expect(body).toContain('<em data-tag-content-part="group-label">queue</em>');
    expect(body).toContain('aria-label="Remove composed tag"');
  });
});
