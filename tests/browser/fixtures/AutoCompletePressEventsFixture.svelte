<script lang="ts">
  import { AutoComplete, type AutoCompleteOption, type SelectRootComponent } from '@woodger/antd';
  import { flushSync } from 'svelte';

  let { profile }: { profile: string } = $props();

  type Option = AutoCompleteOption & { source?: string; };
  const Field = AutoComplete<Option, HTMLButtonElement>;
  const first = { value: 'a', label: 'Alpha', source: 'original' };
  const second = { value: 'b', label: 'Beta', source: 'original' };
  let options = $state.raw([first, second]);
  let revision = $state(0);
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
  const changesOptions = $derived(profile === 'remove' || profile === 'replace');
  const selectionHandler = $derived(changesOptions ? selectForRevision(revision)
    : profile === 'unmount' ? onSelect : undefined);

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

  function onChange(value: string | undefined, option?: Partial<Option>) {
    if (changesOptions) {
      events.push(['change', value, option?.label ?? null, option?.source ?? null]);
      flushSync(() => {
        revision++;
        options = profile === 'remove' ? [second] : [{ ...first, source: 'replacement' }, second];
      });
      return;
    }

    events.push(['change', value ?? null]);
    if (profile === 'unmount') flushSync(() => { mounted = false; });
  }

  function onSelect(value: string, option: AutoCompleteOption) {
    events.push(['select', value, option.label]);
  }

  /** The owner installs a different callback when the options change. */
  function selectForRevision(ownerRevision: number) {
    return (value: string, option: Option) => {
      events.push(['select', ownerRevision, value, option.label ?? null, option.source ?? null]);
    };
  }

  function popupContainer(trigger: HTMLElement) { return trigger; }
</script>

<style>
  :global(#replacement) {
    width: 240px;
    height: 32px;
  }
</style>

<div style="width:240px;">
  {#if mounted}
    <Field id="source-search" {options} {components} virtual={false} transitionName=""
      getPopupContainer={localPopup ? popupContainer : undefined}
      {onClick} {onMouseDown} {onChange}
      onSelect={selectionHandler}
      onOpenChange={open => events.push(['open', open])} />
  {/if}
</div>
<output id="press-events">{JSON.stringify(events)}</output>
