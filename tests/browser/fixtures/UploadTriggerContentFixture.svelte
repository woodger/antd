<script lang="ts">
  import { untrack } from 'svelte';
  import { ConfigProvider, Upload, UploadDragger, type RenderEmptyContent } from '@woodger/antd';
  import {
    triggerContentValues, uploadTriggerContentPhases,
    type UploadTriggerContentPhase, type UploadTriggerContentProfile
  } from '../upload/upload-trigger-content-driver';

  let { profile, initialPhase = 'composed' }: {
    profile: UploadTriggerContentProfile;
    initialPhase?: UploadTriggerContentPhase;
  } = $props();
  let index = $state(untrack(() => uploadTriggerContentPhases.indexOf(initialPhase)));
  let phase = $derived(uploadTriggerContentPhases[index]);
  let selections = $state<string[]>([]);
  let Widget = $derived(profile.drag ? UploadDragger : Upload);
  let style = $derived([
    profile.drag && 'height:128px',
    phase === 'zero-displayed' && 'display:block'
  ].filter(Boolean).join(';') || undefined);
  let children = $derived.by<RenderEmptyContent>(() => {
    if (phase === 'composed' || phase === 'drop-only' || phase === 'disabled') {
      return ['Choose ', [fileWord, ' ', [false, null, 0]]];
    }
    return triggerContentValues[phase];
  });
</script>

{#snippet fileWord()}<strong data-upload-trigger-part="file">file</strong>{/snippet}
<section id="upload-trigger-content" data-phase={phase}>
  <button type="button" onclick={() => index++}>Update trigger content</button>
  <label for="attachment-picker">Attachment</label>
  <input aria-label="Trigger draft" />
  <ConfigProvider theme={{ token: { motion: false } }}>
    <div style="width:400px">
      <Widget id="attachment-picker" prefixCls={profile.prefix} listType={profile.listType}
        showUploadList={profile.list} {style}
        hasControlInside={false} disabled={phase === 'disabled'} openFileDialogOnClick={phase !== 'drop-only'}
        {children} beforeUpload={() => false} onChange={({ file }) => selections.push(file.name)} />
    </div>
  </ConfigProvider>
  <output aria-label="Picked filenames">{JSON.stringify(selections)}</output>
</section>
