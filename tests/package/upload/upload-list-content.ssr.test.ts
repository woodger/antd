import { describe, expect, expectTypeOf, it } from 'vitest';
import type { UploadListContent, UploadListOptions } from '@woodger/antd';
import reference from '../../reference/ant-design-upload-list-content-reference.json' with { type: 'json' };
import registry from '../../porting-registry';
import { renderUploadListContent } from '../../browser/fixtures/upload-list-content.server';
import { uploadListContentProfiles } from '../../browser/upload/upload-list-content-driver';

describe('Upload list content in the public package', () => {
  it('exposes readonly nested values and typed file renderers in all four slots', () => {
    type Response = { caption: string; };
    type Slots = Pick<UploadListOptions<Response>, 'extra' | 'previewIcon' | 'downloadIcon' | 'removeIcon'>;
    const composed = [0, ['details', false, null]] as const;

    expectTypeOf(composed).toExtend<UploadListContent<Response>>();
    expectTypeOf<Slots[keyof Slots]>().toEqualTypeOf<UploadListContent<Response>>();
    expectTypeOf<Extract<UploadListContent<Response>, { render: unknown; }>['render']>()
      .parameter(0).toHaveProperty('response').toEqualTypeOf<Response | undefined>();
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version,
      revision: registry.upstream.revision
    });
  });

  it.each(uploadListContentProfiles)('renders authored markup in the file list for $id', profile => {
    const { body } = renderUploadListContent(profile);

    expect(body).toContain('<em data-upload-list-part="extra">note</em>');
    expect(body).toContain('<em data-upload-list-part="download">d</em>');
    expect(body).toContain('<em data-upload-list-part="remove">r</em>');
    expect(body).toContain('aria-label="Download file"');
    expect(body).toContain('aria-label="Remove file"');
    if (profile.id === 'picture-card' || profile.id === 'picture-circle') {
      expect(body).toContain('<em data-upload-list-part="preview">p</em>');
      expect(body).toContain('aria-label="Preview file"');
    }
    expect(body).not.toContain('ant-btn-icon-only');
  });

  it('renders a computed zero in preview and extra while preserving download and remove defaults', () => {
    const { body } = renderUploadListContent(uploadListContentProfiles[2], 'file-content');
    const markup = body.replace(/<!--[\s\S]*?-->/g, '');

    expect(markup).toContain('<span class="ant-upload-list-item-extra">A0</span>');
    expect(markup).toContain('<span class="ant-upload-list-item-extra">0</span>');
    expect(markup).toMatch(/aria-label="Preview file"[^>]*>0<\/a>/);
    expect(markup).not.toContain('anticon-eye');
    expect(markup).toContain('anticon-download');
    expect(markup).toContain('anticon-delete');
    expect(markup).toContain('<em data-upload-list-part="remove">r</em>');
  });
});
