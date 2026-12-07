<script lang="ts">
  import { ConfigProvider, Upload, UploadDragger, type UploadChangeParam,
    type UploadFile, type UploadRequestOptions } from '@woodger/antd';
  import {
    uploadIconFiles, uploadIconListTypes, uploadIconLocale, uploadIconProfiles, uploadIconSavedFile,
    uploadIconTheme
  } from '../upload/upload-icon-prefix-driver';

  const params = typeof location === 'undefined' ? undefined : new URLSearchParams(location.search);
  const profile = uploadIconProfiles.find(entry => entry.id === params?.get('profile'))
    ?? uploadIconProfiles[0];
  const prefixCls = profile.id === 'local' ? profile.upload : undefined;
  const theme = { ...uploadIconTheme, ...(params?.has('zero-runtime') && { zeroRuntime: true }) };
  const showUploadList = { showPreviewIcon: true, showDownloadIcon: true, showRemoveIcon: true };
  let namespace = $state('glyph');
  let events = $state<string[]>([]);
  let request: UploadRequestOptions | undefined;

  /** Uses built-in image and generic file placeholders. */
  function isImageUrl(file: UploadFile) {
    return file.type === 'image/png';
  }

  /** Holds the real upload request until the fixture owner finishes it. */
  function customRequest(options: UploadRequestOptions) {
    request = options;
    events = [...events, `request:${options.file.name}`];
    return { abort: () => { events = [...events, `abort:${options.file.name}`]; } };
  }

  /** Settles the original request without moving keyboard focus. */
  function finish() {
    request?.onSuccess?.({ ok: true });
  }

  /** Logs the file state that each owner update received. */
  function change({ file }: UploadChangeParam) {
    const status = 'status' in file ? file.status : undefined;
    events = [...events, `change:${status}:${file.name}`];
  }

  /** Records a removal request while retaining the row. */
  function remove(file: UploadFile) {
    events = [...events, `remove:${file.name}`];
    return false;
  }
</script>

{#snippet dragIcon()}
  <p class={`${profile.upload}-drag-icon`}><span data-upload-icon-dragger class={namespace}>+</span></p>
{/snippet}

<main id="upload-icon-prefix-fixture" data-upload-icon-namespace={namespace}>
  <input aria-label="Upload icon prefix" value={namespace}
    oninput={event => { namespace = event.currentTarget.value; }} />
  <output id="upload-icon-events">{JSON.stringify(events)}</output>
  <button id="upload-icons-finish" type="button" onclick={finish}>Finish icon upload</button>
  <ConfigProvider prefixCls={profile.root} direction={profile.direction} iconPrefixCls={namespace}
    {theme} csp={{ nonce: 'upload-icon-nonce' }}>
    <ConfigProvider iconPrefixCls="">
      {#each uploadIconListTypes as listType}
        <section id={`upload-icons-${listType}`}>
          <Upload {prefixCls} {listType} fileList={uploadIconFiles} {isImageUrl} {showUploadList}
            locale={uploadIconLocale} onRemove={remove}
            onDownload={file => { events = [...events, `download:${file.name}`]; }}
            onPreview={file => { events = [...events, `preview:${file.name}`]; }} />
        </section>
      {/each}
      <section id="upload-icons-live">
        <Upload {prefixCls} defaultFileList={[uploadIconSavedFile]} {customRequest} multiple
          locale={uploadIconLocale} onChange={change} onRemove={remove}>
          <button type="button">Select icon file</button>
        </Upload>
      </section>
      <UploadDragger {prefixCls} showUploadList={false} openFileDialogOnClick={false} children={dragIcon} />
      <UploadDragger {prefixCls} disabled showUploadList={false} children={dragIcon} />
    </ConfigProvider>
    <ConfigProvider iconPrefixCls="anticon">
      <section id="upload-icons-reset">
        <Upload {prefixCls} fileList={[uploadIconSavedFile]} showUploadList={{ showRemoveIcon: false }} />
      </section>
    </ConfigProvider>
    {#if params?.has('sibling')}
      <ConfigProvider iconPrefixCls="fixed">
        <UploadDragger {prefixCls} showUploadList={false} openFileDialogOnClick={false}>
          <p class={`${profile.upload}-drag-icon`}>
            <span class="fixed" data-upload-icon-active>+</span>
            <span class={namespace} data-upload-icon-other>+</span>
          </p>
        </UploadDragger>
      </ConfigProvider>
    {/if}
  </ConfigProvider>
</main>
