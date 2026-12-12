<script lang="ts">
  import { untrack } from 'svelte';
  import {
    AvatarGroup, ConfigProvider, Popconfirm, Popover, Slider, Tooltip, TypographyText,
    TooltipUniqueProvider
  } from '@woodger/antd';
  import {
    describeDirectDestroy, directDestroyMotionOptions, directDestroyOptions, reportNamedDestroyMotion,
    type DirectDestroyProfile
  } from '../popup/direct-destroy-driver';

  let { profile }: { profile: DirectDestroyProfile; } = $props();
  const sample = $derived(describeDirectDestroy(profile));
  let force = $state(untrack(() => sample.forced));
  let open = $state(true);
  let switched = $state(false);
  let label = $state('Initial payload');
  let events = $state.raw<string[]>([]);
  const motionOptions = $derived(directDestroyMotionOptions(profile, report));
  const options = $derived({
    ...directDestroyOptions(profile, force, switched),
    open,
    unique: sample.shared,
    rootClassName: 'direct-destroy-panel',
    mouseEnterDelay: 0,
    mouseLeaveDelay: 0,
    ...motionOptions
  });
  const payload = $derived([label, editor]);
  const avatars = [
    { key: 'a', label: 'Alpha', text: 'A' }, { key: 'b', label: 'Beta', text: 'B' }
  ];

  /** Collects motion events without coupling their timing to the draft state. */
  function report(entry: string) {
    events = [...events, entry];
  }

  /** Changes lifetime and authored content while the visible state stays closed. */
  function dispose() {
    force = false;
    switched = true;
    label = 'Updated payload';
  }
</script>

<svelte:window onanimationstart={event => reportNamedDestroyMotion(event, report)} />

{#snippet trigger()}
  <button type="button" id="direct-destroy-trigger">Trigger</button>
{/snippet}

{#snippet editor()}
  <input id="direct-destroy-editor" aria-label="Popup draft" value="Initial" />
{/snippet}

<ConfigProvider theme={{ token: { motion: sample.motion } }}>
  <main style:padding="120px">
    <TooltipUniqueProvider>
      {#if sample.family === 'popover'}
        <Popover {...options} title={label} content={editor} children={trigger} />
      {:else if sample.family === 'popconfirm'}
        <Popconfirm {...options} title={label} description={editor} children={trigger} />
      {:else if sample.family === 'slider'}
        <Slider defaultValue={42} tooltip={{ ...options, formatter: () => payload }}
          style={{ width: 300 }} />
      {:else if sample.family === 'typography'}
        <TypographyText id="direct-destroy-ellipsis" style={{ width: 100 }}
          ellipsis={{ tooltip: { ...options, title: payload } }}>
          Text that overflows the available width
        </TypographyText>
      {:else if sample.family === 'avatar'}
        <AvatarGroup items={avatars} max={{ count: 1, popover: { ...options, title: label, content: editor } }} />
      {:else}
        <Tooltip {...options} title={payload} children={trigger} />
      {/if}
    </TooltipUniqueProvider>
    <button type="button" id="direct-destroy-toggle" onclick={() => { open = !open; }}>Toggle</button>
    <button type="button" id="direct-destroy-dispose" onclick={dispose}>Dispose</button>
    <button type="button" id="direct-destroy-force" onclick={() => { force = true; }}>Force render</button>
    <output id="direct-destroy-motion" hidden>{JSON.stringify(events)}</output>
  </main>
</ConfigProvider>
