<script lang="ts">
  import {
    ConfigProvider, Upload, type UploadIconRenderer, type UploadItemRenderer,
    type UploadItemRenderActions, type UploadListOptions
  } from '@woodger/antd';
  import { createUploadRendererFiles, uploadRendererLocale } from '../upload/upload-renderer-producers-driver';

  type Response = { caption: string; };
  const theme = { token: { motion: false } };
  const actionsByFile = new Map<string, UploadItemRenderActions>();
  let updated = $state(false);
  let files = $derived(createUploadRendererFiles(updated));
  let events = $state<string[]>([]);

  const iconRender: UploadIconRenderer<Response> = {
    /** Composes file metadata and a zero beside the original thumbnail decision. */
    render(file) {
      return [file.response?.caption, [false, 0]];
    }
  };
  const itemRender: UploadItemRenderer<Response> = {
    /** Keeps the keyed container while selecting origin, replacement, or empty content. */
    render(origin, file, fileList, actions) {
      actionsByFile.set(file.uid, actions);
      if (file.uid === 'pending') {
        return null;
      }

      const context = fileList.map(entry => entry.uid).join(',');
      const item = file.uid === 'broken' && updated ? file.response?.caption : origin;
      return [item, [context, false, 0]];
    }
  };

  const options: UploadListOptions<Response> = {
    showRemoveIcon: true,
    showDownloadIcon: true,
    extra: { render: file => file.response?.caption ?? 0 },
    previewIcon: { render: () => 0 },
    downloadIcon: { render: () => ({
      content: downloadGlyph,
      onClick: event => events.push(`graphic:download:${event.currentTarget.tagName}`)
    }) },
    removeIcon: {
      content: removeGlyph,
      onClick: event => events.push(`graphic:remove:${event.currentTarget.tagName}`)
    }
  };
</script>

{#snippet downloadGlyph()}<em data-authored-graphic="download">save</em>{/snippet}
{#snippet removeGlyph()}<em data-authored-graphic="remove">delete</em>{/snippet}

<section id="upload-renderer-producers">
  <button type="button" onclick={() => { updated = true; }}>Update controlled files</button>
  <button type="button" onclick={event => actionsByFile.get('broken')?.preview(event)}>
    Preview current broken file
  </button>
  <output data-renderer-events>{JSON.stringify(events)}</output>
  <ConfigProvider {theme}>
    <div style="width:640px">
      <Upload fileList={files} disabled={updated} listType="picture-card" showUploadList={options}
        locale={uploadRendererLocale} {iconRender} {itemRender}
        onDownload={file => events.push(`download:${file.uid}`)}
        onPreview={file => events.push(`preview:${file.uid}:${file.response?.caption}`)}
        onRemove={file => { events.push(`remove:${file.uid}`); return false; }}>
        <button type="button">Choose file</button>
      </Upload>
    </div>
  </ConfigProvider>
</section>
