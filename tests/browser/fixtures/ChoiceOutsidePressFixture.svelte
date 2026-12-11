<script lang="ts">
  import type { Snippet } from 'svelte';
  import { AutoComplete, Cascader, ConfigProvider, Select, Slider, Tooltip, TreeSelect }
    from '@woodger/antd';
  import type { CascaderTriggerInfo, TreeSelectInputContext, TreeSelectRootContext }
    from '@woodger/antd';
  import type { ChoiceOutsideProfile } from '../choice-outside-press-driver';

  let { profile }: { profile: ChoiceOutsideProfile } = $props();
  let open = $state(true);
  let events = $state<string[]>([]);
  const options = [{ value: 'alpha', label: 'Alpha' }, { value: 'beta', label: 'Beta' }];
  const theme = { token: { motion: false } };
  const components = $derived(profile.editor === 'root' ? { root: 'button' }
    : profile.editor === 'input' ? { input: 'input' } : undefined);
  const treeComponents = $derived(profile.editor === 'root' ? { root: treeRoot }
    : profile.editor === 'input' ? { input: treeInput } : undefined);
  const settings = $derived({
    open, onOpenChange: request, onBlur: () => { events.push('blur'); },
    id: 'choice-outside-field', 'aria-label': 'Primary choice', style: { width: '210px' },
    transitionName: '', showSearch: true
  });

  /** Records each request, including when the controlled owner keeps the popup open. */
  function request(visible: boolean) {
    events.push(visible ? 'open' : 'close');
    if (profile.accept) open = visible;
  }

  /** Keeps the authored control accessible beside the actual menu. */
  function renderPopup(menu: Snippet) {
    return [popup, menu];
  }
</script>

{#snippet treeRoot(context: TreeSelectRootContext<HTMLButtonElement>)}
  <button {...context.attributes} type="button" {@attach context.register}>Root</button>
{/snippet}

{#snippet treeInput(context: TreeSelectInputContext)}
  <input {...context.attributes} {@attach context.register} />
{/snippet}

{#snippet cascaderTrigger(info: CascaderTriggerInfo)}
  <button type="button" aria-label="Primary choice" aria-expanded={info.open}
    aria-controls={info['aria-controls']} onclick={info.onClick}
    onkeydown={info.onKeyDown} onkeyup={info.onKeyUp}>Root</button>
{/snippet}

{#snippet tooltipPeer()}
  <Tooltip open trigger={[]} unique={false} getPopupContainer={node => node.ownerDocument.body}>
    {#snippet title()}
      <button id="choice-outside-peer" type="button">Tooltip peer</button>
    {/snippet}
    <span>Tooltip trigger</span>
  </Tooltip>
{/snippet}

{#snippet popup()}
  <button type="button" id="choice-outside-inside" onmousedown={event => event.preventDefault()}>
    Inside
  </button>
  {#if profile.owned}{@render tooltipPeer()}{/if}
{/snippet}

<ConfigProvider {theme}>
  <div id="choice-outside-stage" style:margin="70px 70px">
    {#if profile.family === 'select'}
      <Select {...settings} {options} {components} virtual={false} popupRender={renderPopup} />
    {:else if profile.family === 'auto-complete'}
      <AutoComplete {...settings} {options} {components} virtual={false}
        popupRender={renderPopup} />
    {:else if profile.family === 'tree-select'}
      <TreeSelect {...settings} treeData={options} components={treeComponents} virtual={false}
        popupRender={{ render: renderPopup }} />
    {:else}
      <Cascader {...settings} {options} {components} popupRender={{ render: renderPopup }}
        children={profile.editor === 'root' ? cascaderTrigger : undefined} />
    {/if}
  </div>
  {#if profile.range}
    <div id="choice-outside-range"
      style:position="absolute"
      style:top="330px"
      style:left="375px"
      style:width="220px"
    >
      <Slider range defaultValue={[30, 65]} tooltip={false}
        ariaLabelForHandle={['First', 'Last']} />
    </div>
  {/if}
  {#if profile.peer}
    <div id="choice-outside-peer-stage"
      style:position="absolute"
      style:top="270px"
      style:left="380px"
      style:width="180px"
    >
      {#if profile.peer === 'tooltip'}
        {@render tooltipPeer()}
      {:else if profile.peer === 'selector'}
        <Select id="choice-peer-editor" aria-label="Peer selector" mode="multiple" value={['other']}
          open={false} options={[{ label: 'Other option', value: 'other' }]}
          virtual={false} style={{ width: '170px' }} />
      {:else}
        <Select open showSearch={false} options={[{ label: 'Other option', value: 'other' }]}
          virtual={false} style={{ width: '170px' }}
          classNames={{ popup: { root: 'choice-peer-select' } }} />
      {/if}
    </div>
  {/if}
  <div
    style:position="absolute"
    style:top="475px"
    style:left="380px"
    style:display="flex"
    style:gap="15px"
  >
    <button type="button" id="choice-outside-target" onmousedown={event => event.preventDefault()}>
      Outside
    </button>
    <button type="button" id="choice-outside-focus">Outside focus</button>
  </div>
  <output id="choice-outside-events" hidden>{JSON.stringify(events)}</output>
</ConfigProvider>
