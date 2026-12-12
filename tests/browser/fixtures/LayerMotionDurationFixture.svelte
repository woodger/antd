<script lang="ts">
  import { ConfigProvider, Modal, Tooltip, TooltipUniqueProvider } from '@woodger/antd';
  import {
    layerDurationTheme, type LayerDurationProfile
  } from '../motion/layer-motion-duration-driver';

  let { profile }: { profile: LayerDurationProfile } = $props();
  const theme = $derived(layerDurationTheme(profile));
  let open = $state(false);
  let events = $state<boolean[]>([]);
</script>

<section
  style:--layer-motion-time="400ms"
  style:margin="160px 90px"
>
  <ConfigProvider {theme}>
    <button id="layer-duration-open" type="button" onclick={() => { open = true; }}>
      Open dialog
    </button>
    <output id="layer-duration-events" hidden>{JSON.stringify(events)}</output>
    <Modal {open} getContainer={false} destroyOnHidden title="Duration dialog" footer={null}
      rootClassName="duration-modal-root" classNames={{ mask: 'duration-modal-mask' }}
      afterOpenChange={visible => { events.push(visible); }}>
      <div id="layer-duration-modal-content">
        <button id="layer-duration-close" type="button" onclick={() => { open = false; }}>
          Close dialog
        </button>
      </div>
    </Modal>
    <TooltipUniqueProvider>
      <Tooltip title="First tooltip" rootClassName="layer-duration-tooltip" mouseEnterDelay={0}>
        <button id="layer-duration-first" type="button">First trigger</button>
      </Tooltip>
      <Tooltip title="Second tooltip" rootClassName="layer-duration-tooltip" mouseEnterDelay={0}>
        <button id="layer-duration-second" type="button" style:margin-left="160px">
          Second trigger
        </button>
      </Tooltip>
    </TooltipUniqueProvider>
  </ConfigProvider>
</section>
