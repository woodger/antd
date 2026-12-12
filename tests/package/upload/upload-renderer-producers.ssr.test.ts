import { Upload, type UploadProps } from '@woodger/antd';
import { render } from 'svelte/server';
import { expect, it, vi } from 'vitest';
import {
  createUploadRendererFiles, uploadRendererListTypes
} from '../../browser/upload/upload-renderer-producers-driver';
import source from '../../reference/ant-design-upload-renderer-producers-reference.json';

it.each(uploadRendererListTypes)('builds the source Upload row before running itemRender for %s', listType => {
  const sample = source.ssr.find(entry => entry.listType === listType);
  if (!sample) {
    throw new Error(`Missing Upload renderer reference for ${listType}`);
  }

  type Response = { caption: string; };
  const calls: unknown[] = [];
  const files = createUploadRendererFiles();
  const props: UploadProps<Response> = {
    fileList: files, listType, disabled: true,
    iconRender: { render: (file, kind) => {
      calls.push([file.uid, 'icon', kind]);
      return 0;
    } },
    showUploadList: {
      showRemoveIcon: file => {
        calls.push([file.uid, 'showRemove']);
        return true;
      },
      removeIcon: { render: file => {
        calls.push([file.uid, 'remove']);
        return 0;
      } },
      showDownloadIcon: file => {
        calls.push([file.uid, 'showDownload']);
        return true;
      },
      downloadIcon: { render: file => {
        calls.push([file.uid, 'download']);
        return false;
      } },
      extra: { render: file => {
        calls.push([file.uid, 'extra']);
        return [];
      } },
      showPreviewIcon: file => {
        calls.push([file.uid, 'showPreview']);
        return true;
      },
      previewIcon: { render: file => {
        calls.push([file.uid, 'preview']);
        return 0;
      } }
    },
    itemRender: { render(origin, file, list, actions) {
      const original = files.find(item => item.uid === file.uid);
      calls.push([file.uid, 'item', typeof origin === 'function', file === original, list === files,
        Object.keys(actions)]);
      if (file.uid === 'pending') {
        return null;
      }
      return file.uid === 'broken' ? [false, 0] : origin;
    } }
  };

  vi.useFakeTimers();
  try {
    const { body } = render(Upload<Response>, { props });

    expect(calls).toEqual(sample.calls);
    expect(body.match(/class="[^"]*\bant-upload-list-item-container\b[^"]*"/g)).toHaveLength(sample.containers);
    expect(body.match(/class="[^"]*\bant-upload-list-item-name\b[^"]*"/g)).toHaveLength(sample.origins);
    expect(body.match(/class="[^"]*\bant-upload-list-item-image\b[^"]*"/g) ?? []).toHaveLength(sample.images);
    expect(body).toMatch(/<div data-ant-upload-item-container[^>]*>(?:<!--[^>]*-->)*0(?:<!--[^>]*-->)*<\/div>/);
    expect(vi.getTimerCount()).toBe(0);
  }
  finally {
    vi.useRealTimers();
  }
});
