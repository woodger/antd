<script module lang="ts">
  export interface ChoicePopupStyleProfile {
    id: string;
    family: string;
    width?: number;
    modal?: boolean;
    cssText?: boolean;
  }
</script>

<script lang="ts">
  import { AutoComplete, ConfigProvider, Modal, Pagination, Select, enUS } from '@woodger/antd';
  import type { SelectProps, SelectStyle, SelectStyles } from '@woodger/antd';

  let { profile }: { profile: ChoicePopupStyleProfile; } = $props();
  const options = [
    { value: 'alpha', label: 'Alpha' }, { value: 'beta', label: 'Beta' }
  ];
  const theme = { token: { motion: false } };
  const phases = ['merge', 'direct', 'reset', 'zero'];
  let phase = $state('merge');

  const popupStyle = $derived.by((): SelectStyle => {
    if (phase === 'reset') {
      return null;
    }
    if (phase === 'zero') {
      return { zIndex: 0, '--raw-popup': 'zero' };
    }
    if (profile.cssText) {
      return 'padding-top:11px;color:rgb(7, 8, 9);width:302px;z-index:1740 !important;--raw-popup:text';
    }
    return {
      width: 302, zIndex: 1740, paddingTop: phase === 'direct' ? undefined : 11,
      color: 'rgb(7, 8, 9)', '--raw-popup': phase
    };
  });

  /** Keeps the test popup inside its owner so that styles also apply under Modal. */
  function popupContainer(trigger: HTMLElement) {
    return trigger.closest<HTMLElement>('.choice-audit') ?? trigger;
  }

  /** Records the authored popup setting in the public semantic callback. */
  function styleSlots({ props }: { props: Pick<SelectProps, 'popupStyle'>; }): SelectStyles {
    const style = props.popupStyle;
    const descriptor = typeof style === 'string' ? 'css' : style === null ? 'null' : String(style?.zIndex);
    return {
      root: { '--author-popup': descriptor },
      popup: {
        root: {
          paddingTop: 5, color: 'rgb(1, 2, 3)', zIndex: phase === 'merge' ? 0 : undefined,
          '--semantic-popup': 'semantic'
        },
        list: { '--audit-list': 'list' }, listItem: { '--audit-item': 'item' }
      }
    };
  }

  const settings = $derived({
    id: 'audit-editor', 'aria-label': 'Audit editor', showSearch: true,
    popupMatchSelectWidth: profile.width ?? false, getPopupContainer: popupContainer,
    popupStyle, styles: styleSlots
  });
</script>

{#snippet body()}
  <section class="choice-audit">
    {#if profile.family === 'select'}
      <Select {...settings} {options} />
    {:else if profile.family === 'auto-complete'}
      <AutoComplete {...settings} {options} />
    {:else}
      <Pagination total={51} showSizeChanger={settings} />
    {/if}
    {#each phases as name}
      <button type="button" data-audit-phase={name} onclick={() => { phase = name; }}>{name}</button>
    {/each}
  </section>
{/snippet}

<ConfigProvider {theme} locale={enUS}>
  {#if profile.modal}
    <Modal open footer={null} zIndex={1400} getContainer={false} keyboard={false}>
      {@render body()}
    </Modal>
  {:else}
    {@render body()}
  {/if}
</ConfigProvider>
