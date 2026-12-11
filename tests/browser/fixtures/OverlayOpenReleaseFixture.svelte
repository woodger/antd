<script lang="ts">
  import { ConfigProvider, Popconfirm, Popover, Table, Tooltip } from '@woodger/antd';
  import type { TableColumn } from '@woodger/antd';
  import {
    overlayReleaseOptions, type OverlayReleaseEvent, type OverlayReleaseOwner, type OverlayReleaseProfile
  } from '../popup/overlay-open-release-driver';

  let { owner, profile }: { owner: OverlayReleaseOwner; profile: OverlayReleaseProfile; } = $props();
  let changed = $state(false);
  let events = $state.raw<OverlayReleaseEvent[]>([]);
  const options = $derived({
    ...overlayReleaseOptions(profile, changed),
    rootClassName: 'release-audit',
    onOpenChange: (open: boolean) => record(['request', open]),
    afterOpenChange: (open: boolean) => record(['complete', open])
  });
  const dataSource = [{ key: 'item', amount: 1 }];
  type Row = (typeof dataSource)[number];
  const columns: TableColumn<Row>[] = [{
    key: 'amount',
    title: 'Amount',
    dataIndex: 'amount',
    sorter: (left, right) => left.amount - right.amount
  }];

  /** Records each overlay notification in delivery order alongside Table changes. */
  function record(event: OverlayReleaseEvent) {
    events = [...events, event];
  }
</script>

{#snippet trigger()}
  <button id="release-trigger" type="button">Open panel</button>
{/snippet}

{#snippet draft()}
  <input id="release-draft" aria-label="Popup draft" value="Initial popup draft" />
{/snippet}

<ConfigProvider theme={{ token: { motion: false } }}>
  <button id="release-control" type="button" onclick={() => changed = !changed}>Change control</button>
  {#if owner === 'tooltip'}
    <Tooltip {...options} title={draft} children={trigger} />
  {:else if owner === 'popover'}
    <Popover {...options} content={draft} children={trigger} />
  {:else if owner === 'popconfirm'}
    <Popconfirm {...options} title={draft} children={trigger} />
  {:else}
    <section id="release-table">
      <Table {columns} {dataSource} pagination={false} showSorterTooltip={{ ...options, title: draft }}
        onChange={change => record(['sort', change.sorter?.order ?? null])} />
    </section>
  {/if}
</ConfigProvider>
<output id="release-events" hidden>{JSON.stringify(events)}</output>
