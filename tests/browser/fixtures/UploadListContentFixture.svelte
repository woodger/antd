<script lang="ts">
  import { untrack } from 'svelte';
  import { ConfigProvider, Upload, UploadDragger, enUS, type UploadListOptions } from '@woodger/antd';
  import {
    createContentFiles, updateContentFiles, uploadListContentPhases, uploadListStaticContent,
    type ContentFile, type ContentPhase, type UploadListContentProfile
  } from '../upload/upload-list-content-driver';

  let { profile, initialPhase = 'composed' }: {
    profile: UploadListContentProfile;
    initialPhase?: ContentPhase;
  } = $props();
  let phaseIndex = $state(untrack(() => uploadListContentPhases.indexOf(initialPhase)));
  let phase = $derived(uploadListContentPhases[phaseIndex]);
  let files = $state.raw(createContentFiles());
  let events = $state<string[]>([]);
  let options = $derived.by<UploadListOptions<{ caption: string }>>(() => {
    if (phase === 'composed') {
      return {
        showDownloadIcon: true,
        showRemoveIcon: canRemove,
        extra: [' (', [note, false, null, 0], ')'],
        previewIcon: ['(', [open, 0], ')'],
        downloadIcon: ['(', [save, 0], ')'],
        removeIcon: ['(', [clear, 0], ')']
      };
    }
    if (phase === 'file-content' || phase === 'updated-file') {
      return computedOptions;
    }

    const value = uploadListStaticContent[phase];
    return {
      showDownloadIcon: true,
      showRemoveIcon: canRemove,
      extra: value,
      previewIcon: value,
      downloadIcon: value,
      removeIcon: value
    };
  });
  let Component = $derived(profile.dragger ? UploadDragger : Upload);

  /** Leaves the uploading row in the list while checking action visibility. */
  function canRemove(file: ContentFile) {
    return file.uid !== 'pending';
  }

  /** Uses the live generic payload for one row and falsy renderer results for two others. */
  function fromFile(file: ContentFile) {
    if (file.uid === 'first') {
      return [file.response?.caption, [false, 0]];
    }
    if (file.uid === 'second') {
      return 0;
    }
    if (file.uid === 'third') {
      return false;
    }
    return null;
  }

  const computedOptions: UploadListOptions<{ caption: string }> = {
    showDownloadIcon: true,
    showRemoveIcon: canRemove,
    extra: { render: fromFile },
    previewIcon: { render: fromFile },
    downloadIcon: { render: fromFile },
    removeIcon: { render: file => file.uid === 'first' ? clear : fromFile(file) }
  };

  /** Changes just the owner's list between the two file-based phases. */
  function advance() {
    phaseIndex += 1;
    if (phase === 'updated-file') {
      files = updateContentFiles(files);
    }
  }

</script>

{#snippet note()}<em data-upload-list-part="extra">note</em>{/snippet}
{#snippet open()}<em data-upload-list-part="preview">p</em>{/snippet}
{#snippet save()}<em data-upload-list-part="download">d</em>{/snippet}
{#snippet clear()}<em data-upload-list-part="remove">r</em>{/snippet}
<section id="upload-list-content" data-phase={phase}>
  <button type="button" onclick={advance}>Update file-list content</button>
  <ConfigProvider locale={enUS} direction={profile.direction} theme={{ token: { motion: false } }}>
    <div style="width:640px">
      <Component fileList={files} listType={profile.id} showUploadList={options}
        isImageUrl={() => false}
        onPreview={profile.hasPreview ? file => events.push('preview:' + file.uid) : undefined}
        onDownload={file => events.push('download:' + file.uid)}
        onRemove={file => {
          events.push('remove:' + file.uid);
          return phase === 'absent';
        }}
        onChange={({ file, fileList }) => {
          const status = 'status' in file ? file.status : undefined;
          events.push('change:' + file.uid + ':' + status);
          files = fileList;
        }}><button type="button">Upload</button></Component>
    </div>
  </ConfigProvider>
  <output id="upload-list-events">{JSON.stringify(events)}</output>
</section>
