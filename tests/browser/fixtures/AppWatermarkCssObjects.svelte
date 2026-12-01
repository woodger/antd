<script lang="ts">
  import { App, ConfigProvider, Watermark } from '@woodger/antd';
  import AppCssObjectContent from './AppCssObjectContent.svelte';
  import AppCustomRoot from './AppCustomRoot.svelte';
  import appCase from './ant-design-app-css-object-reference.json';
  import watermarkCase from './ant-design-watermark-css-object-reference.json';

  let { kind }: { kind: 'app' | 'watermark'; } = $props();
  let phase = $state(0);
  let removed = $state(0);
  let appRoot = $state<HTMLElement>();
  let watermarkRoot = $state<HTMLDivElement>();
</script>

{#snippet editor()}
  <input id="probe-editor" aria-label="Draft" value="Seed" />
{/snippet}

<button type="button" id="probe-update" disabled={phase >= 2} onclick={() => phase += 1}>
  Update styles
</button>
<output id="probe-phase">{phase}</output>
<output id="probe-ref">{kind === 'app' ? appRoot?.localName : watermarkRoot?.localName}</output>
<output id="probe-removed">{removed}</output>
<ConfigProvider app={appCase.settings.provider} watermark={watermarkCase.settings.provider}
  theme={{ token: { motion: false } }}>
  {#if kind === 'app'}
    <App component={AppCustomRoot} label="Styled App" class="probe-wrapper"
      bind:nativeElement={appRoot} style={appCase.settings.phases[phase]}>
      <AppCssObjectContent children={editor} />
    </App>
  {:else}
    <Watermark class="probe-wrapper" bind:nativeElement={watermarkRoot}
      style={watermarkCase.settings.phases[phase]} content="Watermark probe" zIndex={7}
      onRemove={() => removed += 1}>
      {@render editor()}
    </Watermark>
  {/if}
</ConfigProvider>
