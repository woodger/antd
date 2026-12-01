<script lang="ts">
  import { Select, type SelectOption, type SelectRootComponent } from '@woodger/antd';
  import { flushSync, type Snippet } from 'svelte';

  let { profile }: { profile: string } = $props();

  const Field = Select<string, 'multiple' | undefined, SelectOption<string>, false, HTMLButtonElement>;
  const options = [{ value: 'a', label: 'Alpha' }, { value: 'b', label: 'Beta' }];
  const noOptions: SelectOption<string>[] = [];
  const rawRoot: SelectRootComponent<HTMLButtonElement> = {
    element: 'button',
    props: {
      id: 'replacement',
      type: 'button',
      'aria-label': 'Choose',
      onmousedown: ownDown,
      onclick: ownClick
    }
  };
  const components = $derived(profile === 'raw' ? { root: rawRoot }
    : profile === 'textarea' ? { input: 'textarea' } : undefined);
  const localPopup = $derived(['nested', 'raw', 'detach'].includes(profile));
  let events = $state<unknown[][]>([]);
  let listener = $state<'first' | 'off' | 'second'>('first');
  let ownedOpen = $state(false);
  const pressListener = $derived(profile === 'prefix-click-only' || listener === 'off' ? undefined
    : listener === 'first' ? down : updatedDown);

  /** Capture the native event fields while currentTarget still refers to its listener. */
  function record(name: string, event: MouseEvent) {
    const current = event.currentTarget;
    const target = event.target;
    const region = current instanceof Element
      ? current.id === 'replacement' ? 'replacement'
        : current.matches('.ant-select') ? 'selector'
          : current.matches('.ant-select-dropdown') ? 'popup' : 'editor'
      : null;
    const label = target instanceof Element ? target.id || target.localName : null;
    events.push([name, region, event.defaultPrevented, label]);
  }

  function down(event: MouseEvent) { record('down', event); }

  function updatedDown(event: MouseEvent) { record('updated-down', event); }

  function click(event: MouseEvent) { record('click', event); }

  function ownDown(event: MouseEvent) { record('own-down', event); }

  function ownClick(event: MouseEvent) { record('own-click', event); }

  function nativeDown(event: MouseEvent) {
    event.preventDefault();
    record('native-down', event);
  }

  function nativeClick(event: MouseEvent) {
    event.preventDefault();
    record('native-click', event);
  }

  function openChange(next: boolean) {
    events.push(['open', next]);
    if (profile === 'detach') ownedOpen = next;
  }

  function selectionChange(next: string | readonly string[] | undefined) {
    events.push(['change', next ?? null]);
    if (profile === 'detach') flushSync(() => { ownedOpen = false; });
  }

  function popupContainer(trigger: HTMLElement) { return trigger; }

  function changeListener() { listener = listener === 'first' ? 'off' : 'second'; }
</script>

{#snippet leading()}<span id="leading">Prefix</span>{/snippet}
{#snippet trailing()}<span id="trailing">Suffix</span>{/snippet}
{#snippet clearIcon()}<span id="clear-icon">x</span>{/snippet}
{#snippet footer(menu: Snippet)}
  <div>
    {@render menu()}
    <button id="footer-action" type="button" onclick={() => events.push(['footer'])}>Footer</button>
  </div>
{/snippet}

<div style="width:240px;">
  <Field id="source-search" showSearch={profile !== 'suffix'} transitionName="" virtual={false}
    options={profile === 'empty' ? noOptions : options}
    mode={profile === 'multiple' ? 'multiple' : undefined}
    defaultValue={profile === 'clear' ? 'a' : undefined}
    allowClear={profile === 'clear' ? { clearIcon } : undefined}
    open={profile === 'controlled' ? false : profile === 'detach' ? ownedOpen : undefined}
    prefix={profile.startsWith('prefix') || profile === 'multiple' ? leading : undefined}
    suffix={profile === 'suffix' ? () => trailing : undefined}
    {components} getPopupContainer={localPopup ? popupContainer : undefined}
    popupRender={profile === 'footer' ? () => footer : undefined}
    onMouseDown={pressListener}
    onClick={click} onChange={selectionChange} onOpenChange={openChange}
    onClear={() => events.push(['clear'])}
    onmousedown={profile === 'native' ? nativeDown : undefined}
    onclick={profile === 'native' ? nativeClick : undefined} />
</div>
{#if profile === 'lifecycle'}
  <button id="change-listener" type="button" onclick={changeListener}>Change listener</button>
{/if}
<output id="press-events">{JSON.stringify(events)}</output>

<style>
  :global(#replacement) {
    width: 240px;
    height: 32px;
  }
</style>
