<script lang="ts">
  import {
    TreeSelect, type TreeSelectInputContext, type TreeSelectNode, type TreeSelectRootContext
  } from '@woodger/antd';

  let { profile, hover }: { profile: string; hover: boolean; } = $props();

  const Field = TreeSelect<string, TreeSelectNode, HTMLButtonElement, HTMLTextAreaElement>;
  const treeData = [{ value: 'a', title: 'Alpha' }, { value: 'b', title: 'Beta' }];
  let events = $state<unknown[][]>([]);
  let ownerOpen = $state(false);
  const raw = $derived(profile === 'raw' || profile === 'controlled');
  const nested = $derived(raw || profile === 'nested');
  const replacementProps = $derived({
    id: 'replacement',
    type: 'button' as const,
    onmousedown: onOwnMouseDown,
    onclick: onOwnClick,
    onmouseenter: hover ? onOwnMouseEnter : undefined,
    onmouseleave: hover ? onOwnMouseLeave : undefined
  });

  function mouseRegion(current: EventTarget | null) {
    if (!(current instanceof Element)) return null;
    if (current.id === 'replacement') return 'replacement';
    if (current.matches('.ant-select-dropdown')) return 'popup';

    return current.matches('.ant-select') ? 'selector' : current.localName;
  }

  function recordPress(name: string, event: MouseEvent) {
    const target = event.target;
    // React and Svelte assign different IDs to the option title.
    const label = target instanceof Element
      ? ['source-search', 'replacement'].includes(target.id) ? target.id : target.localName
      : null;
    events.push([name, mouseRegion(event.currentTarget), event.defaultPrevented, label]);
  }

  function recordHover(name: string, event: MouseEvent) {
    events.push([name, event.type, mouseRegion(event.currentTarget)]);
  }

  function onMouseDown(event: MouseEvent) { recordPress('down', event); }

  function onClick(event: MouseEvent) { recordPress('click', event); }

  function onOwnMouseDown(event: MouseEvent) { recordPress('own-down', event); }

  function onOwnClick(event: MouseEvent) { recordPress('own-click', event); }

  function onMouseEnter(event: MouseEvent) { recordHover('enter', event); }

  function onMouseLeave(event: MouseEvent) { recordHover('leave', event); }

  function onOwnMouseEnter(event: MouseEvent) { recordHover('own-enter', event); }

  function onOwnMouseLeave(event: MouseEvent) { recordHover('own-leave', event); }

  function onOpenChange(open: boolean) {
    events.push(['open', open]);
    if (open) ownerOpen = true;
  }

  function popupContainer(trigger: HTMLElement) { return trigger; }
</script>

<style>
  .field {
    width: 240px;
  }
  :global(#replacement) {
    width: 240px;
    height: 32px;
  }
  #outside {
    position: fixed;
    left: 420px;
    top: 10px;
  }
</style>

{#snippet root(context: TreeSelectRootContext<HTMLButtonElement>)}
  <button {...context.attributes} {@attach context.register}>Choose</button>
{/snippet}

{#snippet textarea(context: TreeSelectInputContext<HTMLTextAreaElement>)}
  <textarea {...context.attributes} {@attach context.register}></textarea>
{/snippet}

<div class="field">
  <Field id="source-search" showSearch {treeData} virtual={false} transitionName=""
    components={raw ? { root: { render: root, props: replacementProps } }
      : profile === 'textarea' ? { input: textarea } : undefined}
    getPopupContainer={nested ? popupContainer : undefined}
    defaultOpen={hover}
    open={profile === 'controlled' ? ownerOpen : undefined}
    {onClick} onMouseDown={profile === 'without-press-callback' ? undefined : onMouseDown} {onOpenChange}
    onMouseEnter={hover ? onMouseEnter : undefined}
    onMouseLeave={hover ? onMouseLeave : undefined}
    onChange={value => events.push(['change', value ?? null])} />
</div>
{#if hover}<button id="outside" type="button">Outside</button>{/if}
<output id="press-events" hidden>{JSON.stringify(events)}</output>
