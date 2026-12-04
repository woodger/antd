import { render } from 'svelte/server';
import { describe, expect, expectTypeOf, it, vi } from 'vitest';
import { Upload, UploadDragger } from '@woodger/antd';
import type { RenderEmptyContent, UploadDraggerProps, UploadProps } from '@woodger/antd';
import registry from '../../porting-registry';
import structure from '../../browser/fixtures/ant-design-upload-trigger-structure-reference.json';
import motion from '../../browser/fixtures/ant-design-upload-trigger-motion-reference.json';
import UploadTriggerScope from '../../browser/fixtures/UploadTriggerScope.svelte';
import { renderUploadTriggerContent } from '../../browser/fixtures/upload-trigger-content.server';
import { uploadTriggerContentProfiles } from '../../browser/upload/upload-trigger-content-driver';

describe('Upload trigger SSR', () => {
  it('pins picker structure and trigger motion to the source revision', () => {
    for (const reference of [structure.reference, motion.reference]) {
      expect(reference).toMatchObject({
        version: registry.upstream.version,
        revision: registry.upstream.revision,
        archiveSha256: registry.upstream.archiveSha256
      });
    }
    expect(structure.cases).toHaveLength(16);
    expect(motion.cases).toHaveLength(6);
  });

  it.each(structure.cases)(
    'renders one native picker for $sample.id without browser resources', ({ sample, result }) => {
      vi.useFakeTimers();
      try {
        const body = render(UploadTriggerScope, { props: { sample } }).body;

        expect(body.match(/type="file"/g) ?? []).toHaveLength(result.inputs.length);
        expect(body.match(/class="ant-upload ant-upload-select\b/g) ?? [])
          .toHaveLength(result.selectCount);
        expect(body).not.toContain('ant-upload-animate-inline-appear');
        expect(vi.getTimerCount()).toBe(0);
      } finally {
        vi.useRealTimers();
      }
    }
  );
});

describe('Upload composed trigger content', () => {
  it('accepts nested readonly data in the exposed trigger contracts', () => {
    const caption = ['Choose ', [0, true, null]] as const;

    expectTypeOf(caption).toExtend<UploadProps['children']>();
    expectTypeOf<UploadProps['children']>().toEqualTypeOf<RenderEmptyContent>();
    expectTypeOf<UploadDraggerProps['children']>().toEqualTypeOf<RenderEmptyContent>();

    for (const Component of [Upload, UploadDragger]) {
      const { body } = render(Component, { props: { children: caption } });
      expect(body.replace(/<!--[\s\S]*?-->/g, '')).toContain('Choose 0');
    }
  });

  it.each(uploadTriggerContentProfiles)('renders composed content and one labeled picker for $id', profile => {
    const { body } = renderUploadTriggerContent(profile);
    const markup = body.replace(/<!--[\s\S]*?-->/g, '');

    expect(markup).toContain('Choose <strong data-upload-trigger-part="file">file</strong> 0');
    expect(markup).toContain('for="attachment-picker"');
    expect(markup).toContain('id="attachment-picker"');
    expect(markup.match(/type="file"/g)).toHaveLength(1);
  });

  it('keeps zero inside a hidden select trigger and the empty container inside Dragger', () => {
    const select = renderUploadTriggerContent(uploadTriggerContentProfiles[1], 'zero').body;
    const dragger = renderUploadTriggerContent(uploadTriggerContentProfiles[3], 'absent').body;

    expect(select).toContain('ant-upload-hidden');
    expect(select.replace(/<!--[\s\S]*?-->/g, '')).toMatch(/type="file"[^>]*>0<\/span>/);
    expect(select).not.toContain('id="attachment-picker"');
    expect(dragger).toContain('class="files-drag-container"');
    expect(dragger).toContain('tabindex="0"');
    expect(dragger).not.toContain('id="attachment-picker"');
  });
});
