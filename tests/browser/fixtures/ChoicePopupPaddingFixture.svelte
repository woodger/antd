<script lang="ts">
  import { AutoComplete, Cascader, Select } from '@woodger/antd';
  import { paddingOptions, type PaddingField, type PaddingProfile } from '../popup/choice-popup-padding-driver';

  let { field, profile }: { field: PaddingField; profile: PaddingProfile } = $props();
  let events = $state<unknown[][]>([]);

  function popupContainer(trigger: HTMLElement) {
    return trigger;
  }

  let shared = $derived({
    options: paddingOptions, showSearch: true, transitionName: '',
    components: profile === 'replacement-editor' ? { input: 'textarea' as const } : undefined,
    classNames: { root: 'padding-probe-selector', popup: { root: 'padding-probe-popup' } },
    defaultOpen: profile === 'unfocused', open: profile === 'controlled' ? true : undefined,
    getPopupContainer: profile === 'nested' ? popupContainer : undefined,
    onFocus: () => events.push(['focus']),
    onBlur: () => events.push(['blur']),
    onOpenChange: (open: boolean) => events.push(['open', open]),
    onMouseDown: profile === 'without-callback' ? undefined
      : (event: MouseEvent) => events.push(['press', event.defaultPrevented]),
    onClick: () => events.push(['click'])
  });
</script>

<style>
  section {
    margin: 32px;
    width: 240px;
  }
</style>

<section>
  {#if field === 'select'}
    <Select {...shared} virtual={false} />
  {:else if field === 'auto-complete'}
    <AutoComplete {...shared} virtual={false} />
  {:else}
    <Cascader {...shared} styles={{ popup: { root: { padding: 4 } } }} />
  {/if}
</section>
<button id="padding-outside" type="button">Outside</button>
<output id="padding-events">{JSON.stringify(events)}</output>
