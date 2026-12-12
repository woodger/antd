<script lang="ts">
  import {
    ConfigProvider, Dropdown, Table, TableFilter, Tabs, type TableColumn
  } from '@woodger/antd';
  import { getDropdownAnimationOptions, type DropdownAnimationProfile } from '../dropdown/dropdown-animation-driver';

  let { profile }: { profile: DropdownAnimationProfile; } = $props();
  let open = $state(false);
  let updated = $state(false);
  let portal = $state<HTMLDivElement>();
  let completions = $state.raw<boolean[]>([]);
  const rows = [{ key: 'a', value: 'A' }];
  const items = Array.from({ length: 10 }, (_, index) => ({
    key: String(index), label: `Long tab label ${index + 1}`, children: `Panel ${index + 1}`
  }));
  const options = $derived(getDropdownAnimationOptions(profile, updated));
  const dropdownOptions = $derived({
    ...options,
    open,
    rootClassName: 'animation-popup',
    afterOpenChange: report,
    ...(profile === 'dropdown-portal' ? { getPopupContainer: resolvePortal } : {})
  });
  const columns = $derived<TableColumn<typeof rows[number]>[]>([{
    key: 'value', title: 'Value', dataIndex: 'value', filterDropdown: editor,
    filterDropdownProps: dropdownOptions
  }]);

  /** Records motion completion while the buttons keep visibility controlled. */
  function report(visible: boolean) {
    completions = [...completions, visible];
  }

  /** Resolves the transformed owner only when Dropdown has mounted its portal. */
  function resolvePortal() {
    if (!portal) {
      throw new Error('Missing the animation popup portal');
    }
    return portal;
  }
</script>

{#snippet editor()}
  <input id="animation-editor" aria-label="Popup draft" value="Initial" />
{/snippet}

<ConfigProvider prefixCls={profile === 'dropdown-provider-prefix' ? 'suite' : undefined}>
  <button id="animation-open" type="button" onclick={() => { open = true; }}>Open</button>
  <button id="animation-close" type="button" onclick={() => { open = false; }}>Close</button>
  <button id="animation-change" type="button" onclick={() => { updated = true; }}>Change motion</button>
  <main style:margin="120px" style:width="320px">
    <div bind:this={portal} id="animation-portal" style:transform="translateX(25px)">
      {#if profile === 'table-filter'}
        <Table components={{ filter: TableFilter }}
          {columns} dataSource={rows} pagination={false} />
      {:else if profile.startsWith('tabs-')}
        <Tabs {items} more={{ ...options, visible: open, afterOpenChange: report,
          overlayClassName: 'animation-popup', popupRender: editor }} />
      {:else}
        <Dropdown {...dropdownOptions} trigger="click" popupRender={editor}>
          <button type="button" id="animation-trigger">Trigger</button>
        </Dropdown>
      {/if}
    </div>
  </main>
  <output id="animation-completions" hidden>{JSON.stringify(completions)}</output>
</ConfigProvider>
