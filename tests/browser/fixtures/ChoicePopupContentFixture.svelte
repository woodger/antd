<script lang="ts">
  import {
    AutoComplete, Cascader, Select, TreeSelect, type TreeSelectInputContext, type TreeSelectNode
  } from '@woodger/antd';
  import type { Snippet } from 'svelte';
  import {
    contentOptions, contentTree, type ContentField, type ContentProfile
  } from '../popup/choice-popup-content-driver';

  let { field, profile }: { field: ContentField; profile: ContentProfile } = $props();
  let events = $state<unknown[][]>([]);
  const Tree = TreeSelect<string, TreeSelectNode, HTMLDivElement, HTMLTextAreaElement>;

  function popupContainer(trigger: HTMLElement) {
    return trigger;
  }

  function blur(event: FocusEvent) {
    const target = event.relatedTarget;
    events.push(['blur', target instanceof Element ? target.id || target.localName : null]);
  }

  let shared = $derived({
    showSearch: true, transitionName: '',
    components: profile === 'nested-editor' ? { input: 'textarea' as const } : undefined,
    classNames: { root: 'content-probe-selector', popup: { root: 'content-probe-popup' } },
    getPopupContainer: profile === 'nested-button' || profile === 'nested-editor' ? popupContainer : undefined,
    onFocus: () => events.push(['focus']),
    onBlur: blur,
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
  #content-outside {
    position: fixed;
    top: 32px;
    left: 330px;
  }
</style>

{#snippet content(menu: Snippet)}
  {#if profile !== 'replacement'}{@render menu()}{/if}
  <div id="content-background" onclick={() => events.push(['background'])} role="presentation">Details</div>
  <button id="content-button" type="button"
    onmousedown={profile === 'stopped-button' ? event => event.stopPropagation() : undefined}
    onclick={() => events.push(['button'])}>Action</button>
{/snippet}

{#snippet treeEditor(context: TreeSelectInputContext<HTMLTextAreaElement>)}
  <textarea {...context.attributes} {@attach context.register}></textarea>
{/snippet}

<section>
  {#if field === 'select'}
    <Select {...shared} options={contentOptions} virtual={false} popupRender={() => content}
      mode={profile === 'multiple-button' ? 'multiple' : undefined} />
  {:else if field === 'auto-complete'}
    <AutoComplete {...shared} options={contentOptions} virtual={false} popupRender={() => content} />
  {:else if field === 'cascader'}
    <Cascader {...shared} options={contentOptions} popupRender={content}
      multiple={profile === 'multiple-button'} onChange={value => events.push(['change', value])} />
  {:else}
    <Tree {...shared} treeData={contentTree} virtual={false} popupRender={content}
      multiple={profile === 'multiple-button'}
      components={profile === 'nested-editor' ? { input: treeEditor } : undefined} />
  {/if}
</section>
<button id="content-outside" type="button" onfocus={() => events.push(['outside-focus'])}>Outside</button>
<output id="content-events" hidden>{JSON.stringify(events)}</output>
