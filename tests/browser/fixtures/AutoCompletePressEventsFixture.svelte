<script lang="ts">
  import { AutoComplete, type AutoCompleteOption, type SelectRootComponent } from '@woodger/antd';
  import { flushSync } from 'svelte';

  let { profile }: { profile: string } = $props();

  const Field = AutoComplete<AutoCompleteOption, HTMLButtonElement>;
  const options = [{ value: 'a', label: 'Alpha' }, { value: 'b', label: 'Beta' }];
  let events = $state<unknown[][]>([]);
  let mounted = $state(true);
  const replacement: SelectRootComponent<HTMLButtonElement> = {
    element: 'button',
    props: {
      id: 'replacement',
      type: 'button',
      'aria-label': 'Choose',
      onmousedown: onOwnMouseDown,
      onclick: onOwnClick
    }
  };
  const components = $derived(profile === 'raw' ? { root: replacement }
    : profile === 'textarea' ? { input: 'textarea' } : undefined);
  const localPopup = $derived(['nested', 'raw', 'unmount'].includes(profile));

  /** Read the real native event while the receiver and target are available. */
  function record(name: string, event: MouseEvent) {
    const current = event.currentTarget;
    const target = event.target;
    const region = current instanceof Element
      ? current.id === 'replacement' ? 'replacement'
        : current.matches('.ant-select') ? 'selector' : 'popup'
      : null;
    const label = target instanceof Element ? target.id || target.localName : null;
    events.push([name, region, event.defaultPrevented, label]);
  }

  function onMouseDown(event: MouseEvent) { record('down', event); }

  function onClick(event: MouseEvent) { record('click', event); }

  function onOwnMouseDown(event: MouseEvent) { record('own-down', event); }

  function onOwnClick(event: MouseEvent) { record('own-click', event); }

  function onChange(value: string | undefined) {
    events.push(['change', value ?? null]);
    if (profile === 'unmount') flushSync(() => { mounted = false; });
  }

  function onSelect(value: string, option: AutoCompleteOption) {
    events.push(['select', value, option.label]);
  }

  function popupContainer(trigger: HTMLElement) { return trigger; }
</script>

<div style="width:240px;">
  {#if mounted}
    <Field id="source-search" {options} {components} virtual={false} transitionName=""
      getPopupContainer={localPopup ? popupContainer : undefined}
      {onClick} {onMouseDown} {onChange}
      onSelect={profile === 'unmount' ? onSelect : undefined}
      onOpenChange={open => events.push(['open', open])} />
  {/if}
</div>
<output id="press-events">{JSON.stringify(events)}</output>

<style>
  :global(#replacement) {
    width: 240px;
    height: 32px;
  }
</style>
