<script lang="ts">
  import { ConfigProvider, Dropdown, Select, type DropdownOpenChangeInfo } from '@woodger/antd';
  import {
    dropdownOwnedPopupCases, dropdownShadowHostId, type DropdownOwnedPopupCase
  } from './dropdown-owned-popup-cases';

  const selected = new URLSearchParams(location.search).get('sample');
  const profile: DropdownOwnedPopupCase = dropdownOwnedPopupCases.find(item => item.id === selected)
    ?? dropdownOwnedPopupCases[0];
  const options = [{ value: 'a', label: 'Alpha' }, { value: 'b', label: 'Beta' }];
  let open = $state(false);
  let selectedValue = $state<string | undefined>('a');
  let requests = $state<[boolean, DropdownOpenChangeInfo['source']][]>([]);

  /** Records each request before the owner applies or rejects it. */
  function handleOpenChange(next: boolean, { source }: DropdownOpenChangeInfo) {
    requests.push([next, source]);
    if (next || !profile.rejectClose) {
      open = next;
    }
  }

  /** Resolves the author-supplied container for the shared shadow profile. */
  function getPortal(trigger: HTMLElement) {
    const document = trigger.ownerDocument;
    const shadow = document.getElementById(dropdownShadowHostId)?.shadowRoot;
    return shadow?.querySelector<HTMLElement>('[data-dropdown-portal]') ?? document.body;
  }
</script>

{#snippet popupPanel()}
  <div style="width:190px">
    <button type="button" id="owned-inset">Dropdown inset</button>
    <div>
      <Select aria-label="Portaled choice" open virtual={false} value={selectedValue}
        style="width:150px" {options} getPopupContainer={getPortal}
        onChange={value => selectedValue = value} />
    </div>
  </div>
{/snippet}

<div id="dropdown-owned-popup-fixture">
  <ConfigProvider theme={{ token: { motion: false } }}>
    <button type="button" id="owned-open" onclick={() => open = true}>Open by owner</button>
    <button type="button" id="owned-outside">Outside Dropdown</button>
    <div style="margin-top:160px">
      <Dropdown {open} trigger={[profile.action]} popupRender={popupPanel} destroyOnHidden
        getPopupContainer={profile.sharedShadow ? getPortal : undefined}
        mouseEnterDelay={profile.enterDelay ?? 0} mouseLeaveDelay={profile.leaveDelay}
        onOpenChange={handleOpenChange}
        classNames={{ root: 'owned-dropdown' }}>
        <button type="button" id="owned-trigger">Open Dropdown</button>
      </Dropdown>
    </div>
  </ConfigProvider>
  <output id="owned-value">{selectedValue}</output>
  <output id="owned-requests">{JSON.stringify(requests)}</output>
</div>
