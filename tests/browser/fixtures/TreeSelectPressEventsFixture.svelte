<script lang="ts">
  import {
    TreeSelect, type TreeSelectInputContext, type TreeSelectNode, type TreeSelectRootContext
  } from '@woodger/antd';

  let { profile }: { profile: string } = $props();

  const Field = TreeSelect<string, TreeSelectNode, HTMLButtonElement, HTMLTextAreaElement>;
  const treeData = [{ value: 'a', title: 'Alpha' }, { value: 'b', title: 'Beta' }];
  let events = $state<unknown[][]>([]);
  let ownerOpen = $state(false);
  const raw = $derived(profile === 'raw' || profile === 'controlled');
  const nested = $derived(raw || profile === 'nested');

  function record(name: string, event: MouseEvent) {
    const current = event.currentTarget;
    const target = event.target;
    const region = current instanceof Element
      ? current.id === 'replacement' ? 'replacement'
        : current.matches('.ant-select-dropdown') ? 'popup' : 'selector'
      : null;
    // React and Svelte assign different IDs to the option title.
    const label = target instanceof Element
      ? ['source-search', 'replacement'].includes(target.id) ? target.id : target.localName
      : null;
    events.push([name, region, event.defaultPrevented, label]);
  }

  function onMouseDown(event: MouseEvent) { record('down', event); }

  function onClick(event: MouseEvent) { record('click', event); }

  function onOwnMouseDown(event: MouseEvent) { record('own-down', event); }

  function onOwnClick(event: MouseEvent) { record('own-click', event); }

  function onOpenChange(open: boolean) {
    events.push(['open', open]);
    if (open) ownerOpen = true;
  }

  function popupContainer(trigger: HTMLElement) { return trigger; }
</script>

{#snippet root(context: TreeSelectRootContext<HTMLButtonElement>)}
  <button {...context.attributes} {@attach context.register}>Choose</button>
{/snippet}

{#snippet textarea(context: TreeSelectInputContext<HTMLTextAreaElement>)}
  <textarea {...context.attributes} {@attach context.register}></textarea>
{/snippet}

<div class="field">
  <Field id="source-search" showSearch {treeData} virtual={false} transitionName=""
    components={raw ? { root: { render: root, props: {
      id: 'replacement', type: 'button', onmousedown: onOwnMouseDown, onclick: onOwnClick
    } } } : profile === 'textarea' ? { input: textarea } : undefined}
    getPopupContainer={nested ? popupContainer : undefined}
    open={profile === 'controlled' ? ownerOpen : undefined}
    {onClick} {onMouseDown} {onOpenChange}
    onChange={value => events.push(['change', value ?? null])} />
</div>
<output id="press-events" hidden>{JSON.stringify(events)}</output>

<style>
  .field {
    width: 240px;
  }
  :global(#replacement) {
    width: 240px;
    height: 32px;
  }
</style>
