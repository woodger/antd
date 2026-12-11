<script lang="ts">
  import { ConfigProvider, Dropdown, type DropdownOpenChangeInfo } from '@woodger/antd';
  import { getDropdownActionOptions, type DropdownActionCase }
    from '../dropdown/dropdown-trigger-actions-driver';

  let { profile }: { profile: DropdownActionCase } = $props();
  const theme = { token: { motion: false } };
  let mounted = $state(true);
  let updated = $state(false);
  let events = $state<Array<[string, boolean, DropdownOpenChangeInfo['source']]>>([]);
  const options = $derived(getDropdownActionOptions(profile, updated));

  /** Tags the listener installed before the owner changes the trigger configuration. */
  function initialOpenChange(open: boolean, info: DropdownOpenChangeInfo) {
    events.push(['initial', open, info.source]);
  }

  /** Tags the replacement listener used by a request that settles after the update. */
  function updatedOpenChange(open: boolean, info: DropdownOpenChangeInfo) {
    events.push(['updated', open, info.source]);
  }
</script>

<ConfigProvider {theme}>
  <button id="dropdown-action-update" type="button" onclick={() => { updated = true; }}>Update</button>
  <button id="dropdown-action-remove" type="button" onclick={() => { mounted = false; }}>Remove</button>
  <button id="dropdown-action-outside" type="button">Outside</button>
  {#if mounted}
    <div class="probe-anchor">
      <Dropdown {...options} onOpenChange={updated ? updatedOpenChange : initialOpenChange}>
        {#snippet popupRender()}
          <div class="probe-content">
            <input id="dropdown-action-input" aria-label="Popup draft" />
          </div>
        {/snippet}
        <button id="dropdown-action-trigger" type="button">Actions</button>
      </Dropdown>
    </div>
  {/if}
  <output id="dropdown-action-events" hidden>{JSON.stringify(events)}</output>
</ConfigProvider>

<style>
  .probe-anchor {
    margin: 100px;
  }
  .probe-content {
    background: white;
    padding: 12px;
  }
</style>
