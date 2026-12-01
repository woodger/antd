<script lang="ts">
  import {
    ConfigProvider, Modal, ModalHolder, createModal,
    type ModalConfirmHandle, type ModalStaticHandle, type ModalSurfaceProps
  } from '@woodger/antd';
  import { untrack } from 'svelte';
  import reference from './ant-design-modal-css-object-reference.json';

  let { id }: { id: string; } = $props();
  const mode = untrack(() => id.slice('css-object-'.length));
  const { classes, phases, provider } = reference.settings;
  const modal = createModal();
  let handle: ModalConfirmHandle | ModalStaticHandle | undefined;
  let phase = $state(0);
  const options = $derived(styleOptions(phase));
  const nativeParts: ModalSurfaceProps | undefined = mode === 'native' ? {
    rootStyle: { '--probe-native-root': 'root' },
    wrapProps: { style: { '--probe-native-wrapper': 'wrapper' } },
    bodyProps: { style: { paddingBlockStart: 7, '--probe-native-body': 'body' } },
    maskProps: { style: { opacity: 0.4, '--probe-native-mask': 'mask' } }
  } : undefined;

  function styleOptions(index: number): ModalSurfaceProps {
    const { style, styles } = phases[index];
    return {
      classNames: classes,
      styles: () => styles,
      style: { ...style, '--probe-phase': String(index) }
    };
  }

  function confirm() {
    const controller = mode === 'context' ? modal : Modal;
    handle = controller.info({
      ...options, title: 'CSS object probe', content: editor, closable: true, mask: true,
      transitionName: '', maskTransitionName: ''
    });
  }

  function update() {
    phase += 1;
    handle?.update(styleOptions(phase));
  }
</script>

{#snippet editor()}
  <input id="probe-editor" aria-label="Draft" value="Seed" />
{/snippet}

<button type="button" id="probe-update" disabled={phase >= phases.length - 1} onclick={update}>
  Update
</button>
<ConfigProvider modal={provider} theme={{ token: { motion: false } }}>
  {#if mode === 'context' || mode === 'static'}
    <button type="button" id="probe-open" onclick={confirm}>Open confirmation</button>
    <ModalHolder {modal} />
  {:else}
    <Modal {...options} {...nativeParts} open title="CSS object probe" getContainer={false}>
      {@render editor()}
    </Modal>
  {/if}
</ConfigProvider>
