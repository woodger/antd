<script lang="ts">
  import { ConfigProvider, Tabs } from '@woodger/antd';
  import {
    tabsEditIconItems, tabsEditIconProfiles, tabsEditIconTheme
  } from '../tabs/tabs-edit-icon-prefix-driver';

  const query = typeof location === 'undefined' ? undefined : new URLSearchParams(location.search);
  const profile = tabsEditIconProfiles.find(entry => entry.id === query?.get('profile'))
    ?? tabsEditIconProfiles[0];
  const prefixCls = profile.id === 'local' ? profile.tabs : undefined;
  const sourceItems = tabsEditIconItems.map(item => {
    if (item.key === 'first') return { ...item, label };
    if (item.key === 'custom') return { ...item, closeIcon };
    return item;
  });
  const theme = {
    ...tabsEditIconTheme,
    ...(query?.has('zero-runtime') && { zeroRuntime: true })
  };
  let namespace = $state('glyph');
  let edits = $state<string[][]>([]);
  let selection = $state<string[][]>([]);
  let portals = $state<HTMLDivElement>();

  /** Mounts the More list outside the ConfigProvider container. */
  function getPopupContainer() {
    return portals ?? document.body;
  }

  /** Records edit requests while the fixture owner keeps the existing tab list. */
  function edit(target: MouseEvent | KeyboardEvent | string, action: 'add' | 'remove') {
    edits = [...edits, [action, typeof target === 'string' ? target : target.type]];
  }
</script>

{#snippet label()}<span class={namespace} data-tabs-authored-label>+</span><span>First tab</span>{/snippet}
{#snippet closeIcon()}<span class={namespace} data-tabs-authored-close>×</span>{/snippet}

<main id="tabs-edit-icon-prefix-fixture" data-tabs-edit-prefix={namespace}>
  <input aria-label="Tabs icon prefix" value={namespace}
    oninput={event => { namespace = event.currentTarget.value; }} />
  <output id="tabs-edit-icon-events">{JSON.stringify(edits)}</output>
  <output id="tabs-edit-icon-selection">{JSON.stringify(selection)}</output>
  <div id="tabs-edit-icon-portals" bind:this={portals}></div>
  <ConfigProvider prefixCls={profile.root} direction={profile.direction} iconPrefixCls={namespace}
    {theme} csp={{ nonce: 'tabs-icon-nonce' }} {getPopupContainer}>
    <ConfigProvider iconPrefixCls="">
      <section style:width="360px">
        <Tabs id="tabs-edit-icon-owner" type="editable-card" items={sourceItems}
          {prefixCls} more={{ trigger: ['click'] }} onEdit={edit}
          onTabClick={key => { selection = [...selection, ['click', key]]; }}
          onChange={key => { selection = [...selection, ['change', key]]; }} />
      </section>
    </ConfigProvider>
    <ConfigProvider iconPrefixCls="anticon">
      <Tabs id="tabs-edit-icon-reset" type="editable-card"
        items={[{ key: 'reset', label: 'Reset icon prefix' }]} />
    </ConfigProvider>
  </ConfigProvider>
</main>
