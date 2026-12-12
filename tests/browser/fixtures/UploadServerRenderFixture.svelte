<script module lang="ts">
  export const settings = ['omitted', 'undefined', 'false', 'true'] as const;
  type Setting = typeof settings[number];
</script>

<script lang="ts">
  import { untrack } from 'svelte';
  import {
    ConfigProvider, Upload, UploadDragger, type UploadProps, type UploadSemanticInfo
  } from '@woodger/antd';

  let { initialSetting = 'omitted' }: { initialSetting?: Setting; } = $props();
  let setting = $state(untrack(() => initialSetting));
  const requests = $state<string[]>([]);
  const options = $derived(setting === 'omitted' ? {} : {
    supportServerRender: setting === 'undefined' ? undefined : setting === 'true'
  });
  const upload = {
    classNames: ({ props }: UploadSemanticInfo) => ({
      root: `upload-provider-server-${props.supportServerRender}`
    }),
    styles: ({ props }: UploadSemanticInfo) => ({
      root: `--upload-provider-server:${props.supportServerRender}`
    })
  };
  const classNames: UploadProps['classNames'] = ({ props }) => ({
    root: `upload-local-server-${props.supportServerRender}`
  });
  const styles: UploadProps['styles'] = ({ props }) => ({
    trigger: `--upload-local-server:${props.supportServerRender}`
  });

  /** Holds the transport so the test can observe any unexpected restart or cancellation. */
  const customRequest: UploadProps['customRequest'] = ({ file }) => {
    requests.push(`request:${file.name}`);
    return { abort: () => requests.push(`abort:${file.name}`) };
  };
</script>

<label>Upload server render setting
  <select bind:value={setting}>
    {#each settings as value}<option {value}>{value}</option>{/each}
  </select>
</label>
<output data-upload-server-requests hidden>{requests.join(',')}</output>
<ConfigProvider {upload} theme={{ token: { motion: false } }}>
  {#each ['upload', 'dragger'] as component (component)}
    {@const Widget = component === 'upload' ? Upload : UploadDragger}
    <section data-upload-server-case={component}>
      <Widget {...options} {classNames} {styles} {customRequest}>
        <button type="button" data-upload-server-trigger="yes">Choose {component} file</button>
      </Widget>
    </section>
  {/each}
</ConfigProvider>
