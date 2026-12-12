<script lang="ts">
  import { untrack, type Snippet } from 'svelte';
  import {
    AvatarGroup, ConfigProvider, Popconfirm, Popover, Tooltip, TooltipUniqueProvider,
    type PopoverContent
  } from '@woodger/antd';
  import type { OverlayContentProfile } from './overlay-content.types';

  let { sample, destroyOnHidden = false, onSnippet }: {
    sample: OverlayContentProfile;
    destroyOnHidden?: boolean;
    onSnippet?: () => void;
  } = $props();
  let open = $state(untrack(() => !sample.forceRender));
  let titleState = $state<[string, [number, string, Snippet]]>(['Title ', [1, ' ', heading]]);
  let bodyState = $state<[string, [number, Snippet]]>(['Body ', [2, editor]]);
  let headingSuffix = $state('');
  const sections = $derived.by((): {
    title?: Exclude<PopoverContent, boolean>;
    body: Exclude<PopoverContent, boolean>;
  } => {
    switch (sample.variant) {
      case 'mixed':
        return {
          title: ['Review ', 0, [' [', heading, ']', false, null]],
          body: ['Summary ', ['step ', 2, ' ', [details, undefined]]]
        };
      case 'empty':
        return { title: [], body: [] };
      case 'empty-nodes':
        return { title: [[false, null], [undefined, true]], body: [' ', [null, false]] };
      case 'zero':
        return { title: [0], body: [[0]] };
      case 'body-only':
        return { body: [] };
      case 'state':
        return { title: titleState, body: bodyState };
    }
  });
  const options = $derived({
    open,
    id: 'structured-panel',
    forceRender: sample.forceRender,
    fresh: sample.fresh,
    destroyOnHidden,
    trigger: 'click' as const,
    mouseEnterDelay: 0,
    mouseLeaveDelay: 0,
    motion: { motionName: '' },
    unique: sample.unique,
    onOpenChange: (next: boolean) => { open = next; }
  });

  /** Changes the same numbers with or without replacing the supplied arrays. */
  function edit() {
    if (sample.mutate) {
      titleState[1][0] += 2;
      bodyState[1][0] += 2;
      return;
    }

    const [titlePrefix, [titleValue, spacer, mark]] = titleState;
    const [bodyPrefix, [bodyValue, field]] = bodyState;
    titleState = [titlePrefix, [titleValue + 2, spacer, mark]];
    bodyState = [bodyPrefix, [bodyValue + 2, field]];
  }

  /** Lets SSR tests detect an embedded Snippet invocation. */
  function headingText() {
    onSnippet?.();
    return 'Nested' + headingSuffix;
  }
</script>

<style>
  .stage {
    margin: 130px 80px;
    width: 320px;
  }
</style>

{#snippet heading()}<strong data-content-mark="heading">{headingText()}</strong>{/snippet}
{#snippet details()}<em data-content-mark="details">finish</em>{/snippet}
{#snippet editor()}<input value="Initial draft" aria-label="Overlay draft" />{/snippet}
{#snippet trigger()}<button type="button" data-content-trigger="">Content trigger</button>{/snippet}

{#snippet overlay()}
  {#if sample.family === 'popover'}
    <Popover {...options} title={sections.title} content={sections.body}
      aria-label={sections.title === undefined ? 'Body only' : undefined} children={trigger} />
  {:else if sample.family === 'popconfirm'}
    <Popconfirm {...options} title={sections.title ?? ''} description={sections.body}
      children={trigger} />
  {:else if sample.family === 'avatar-group'}
    <AvatarGroup items={[
      { key: 'a', label: 'A', text: 'A' },
      { key: 'b', label: 'B', text: 'B' }
    ]} max={{ count: 1, popover: { ...options, title: sections.title, content: sections.body } }} />
  {:else}
    <Tooltip {...options} title={[sections.title, ' / ', sections.body]} children={trigger} />
  {/if}
{/snippet}

<ConfigProvider theme={{ token: { motion: false } }}>
  <button type="button" onclick={() => { open = !open; }}>Toggle content panel</button>
  <button type="button" onclick={edit}>Update content array</button>
  <button type="button" onclick={() => { headingSuffix = ' live'; }}>Update Snippet capture</button>
  <div class="stage">
    {#if sample.unique}
      <TooltipUniqueProvider>
        {@render overlay()}
      </TooltipUniqueProvider>
    {:else}
      {@render overlay()}
    {/if}
  </div>
</ConfigProvider>
