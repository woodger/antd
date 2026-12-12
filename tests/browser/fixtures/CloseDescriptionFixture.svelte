<script lang="ts">
  import { ConfigProvider, Drawer, Modal, Tag, enUS } from '@woodger/antd';
  import { closeDescriptionCases } from './close-description-cases';

  const component = new URLSearchParams(location.search).get('component');
  const theme = { token: { motion: false } };
  let index = $state(0);
  const frame = $derived(closeDescriptionCases[index]);
</script>

<section id="close-description-fixture" data-frame={index}>
  <button type="button" id="advance-close" onclick={() => index += 1}
    disabled={index === closeDescriptionCases.length - 1}>Next</button>
  <span id="close-hint">Shared hint</span>
  <ConfigProvider locale={enUS} {theme}>
    <ConfigProvider locale={'locale' in frame ? frame.locale : undefined}
      tag={frame.provider} modal={frame.provider} drawer={frame.provider}>
      {#if component === 'Modal'}
        <Modal open title="Modal" closable={frame.closable}>Draft</Modal>
      {:else if component === 'Drawer'}
        <Drawer open title="Drawer" closable={frame.closable}>Draft</Drawer>
      {:else}
        <Tag closable={frame.closable}>Draft</Tag>
      {/if}
    </ConfigProvider>
  </ConfigProvider>
</section>
