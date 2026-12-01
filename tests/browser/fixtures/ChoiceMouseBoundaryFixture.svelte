<script module lang="ts">
  export interface ChoiceMouseBoundaryProfile {
    family: string;
    kind: string;
  }

  export interface MouseBoundaryEntry {
    listener: string;
    type: string;
    owner: boolean;
    mouseEvent: boolean;
    relatedOutside: boolean;
    defaultPrevented: boolean;
  }
</script>

<script lang="ts">
  import { AutoComplete, Cascader, ConfigProvider, Pagination, Select, enUS,
    type CascaderTriggerInfo } from '@woodger/antd';

  let { profile }: { profile: ChoiceMouseBoundaryProfile } = $props();
  const theme = { token: { motion: false } };
  const options = [{ value: 'choice', label: 'Choice' }, { value: 'other', label: 'Other' }];
  const pageSizes = [10, 20];
  const classNames = { root: 'hover-owner' };
  let events = $state<MouseBoundaryEntry[]>([]);
  let updated = $state(false);
  let mounted = $state(true);
  let replacement = $state(false);
  let rawRoot = $derived(profile.kind.startsWith('root') || replacement);

  /** Records the callback payload while its currentTarget still denotes the DOM owner. */
  function record(listener: string, event: MouseEvent) {
    const owner = event.currentTarget;
    const related = event.relatedTarget;
    const customCascader = profile.family === 'cascader' && rawRoot;
    const correctOwner = owner instanceof Element
      && (customCascader ? owner.id === 'raw-root' : owner.classList.contains('hover-owner'));
    events.push({
      listener, type: event.type,
      owner: correctOwner,
      mouseEvent: event instanceof MouseEvent,
      relatedOutside: related instanceof HTMLElement && related.id === 'outside',
      defaultPrevented: event.defaultPrevented
    });
  }

  /** Allows the native-event scenario to check cancellation on the original mouseover. */
  function enter(event: MouseEvent) {
    if (profile.kind === 'native') event.preventDefault();
    record('owner', event);
  }

  /** Records the original owner-provided exit until the fixture replaces its handlers. */
  function leave(event: MouseEvent) {
    record('owner', event);
  }

  /** Distinguishes the newest callback from previous registrations on the same node. */
  function updatedEnter(event: MouseEvent) {
    record('updated', event);
  }

  /** Records the existing lowercase callback separately from the selector boundary. */
  function nativeEvent(event: MouseEvent) {
    record('native', event);
  }

  /** Selects the trigger itself as popup container for the nested profile. */
  function placeInSelector(trigger: HTMLElement) {
    return trigger;
  }

  /** Confirms semantic callbacks see the authored mouse handlers on the server. */
  function semanticStyles({ props }: { props: {
    onMouseEnter?: (event: MouseEvent) => void; onMouseLeave?: (event: MouseEvent) => void;
  } }) {
    return { root: { '--hover-handlers': props.onMouseEnter && props.onMouseLeave ? 'both' : 'partial' } };
  }

  const sizeChanger = $derived({
    id: 'mouse-editor', classNames, styles: semanticStyles, open: !rawRoot && profile.kind !== 'disabled',
    onMouseEnter: updated ? updatedEnter : enter, onMouseLeave: updated ? undefined : leave,
    getPopupContainer: profile.kind === 'nested' ? placeInSelector : undefined
  });
  const field = $derived({
    ...sizeChanger, options,
    ...(profile.kind === 'native' ? { onmouseenter: nativeEvent, onmouseleave: nativeEvent } : {})
  });
  const input = $derived(profile.kind === 'editor' || profile.kind === 'native' ? { input: 'textarea' } : undefined);
  const components = $derived(rawRoot ? { root: {
    element: 'button',
    props: {
      id: 'raw-root', class: 'hover-owner',
      ...(profile.kind === 'root-own' ? { onmouseenter: nativeEvent, onmouseleave: nativeEvent } : {})
    }
  } } : input);
</script>

{#snippet cascaderTrigger(context: CascaderTriggerInfo)}
  <button type="button" id="raw-root" onclick={context.onClick}
    onmouseenter={profile.kind === 'root-own' ? nativeEvent : undefined}
    onmouseleave={profile.kind === 'root-own' ? nativeEvent : undefined}>Trigger</button>
{/snippet}

<ConfigProvider {theme} locale={enUS}>
  {#if mounted}
    {#if profile.family === 'pagination'}
      <Pagination total={200} showSizeChanger={sizeChanger} pageSizeOptions={pageSizes} />
    {:else if profile.family === 'auto-complete'}
      <AutoComplete {...field} {components} />
    {:else if profile.family === 'cascader'}
      <Cascader {...field} showSearch disabled={profile.kind === 'disabled'}
        components={input} children={rawRoot ? cascaderTrigger : undefined} />
    {:else}
      <Select {...field} {components} />
    {/if}
  {/if}
  {#if profile.kind === 'lifecycle'}
    <button type="button" id="update-handlers" onclick={() => { updated = true; }}>Update handlers</button>
    <button type="button" id="replace-root" onclick={() => { replacement = true; }}>Replace root</button>
    <button type="button" id="unmount-field" onclick={() => { mounted = false; }}>Unmount field</button>
  {/if}
  <output id="mouse-ledger">{JSON.stringify(events)}</output>
</ConfigProvider>
