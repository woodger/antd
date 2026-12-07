<script lang="ts">
  import {
    ConfigProvider, Transfer, enUS, type TransferKey, type TransferProps
  } from '@woodger/antd';
  import {
    transferRichContentRecords, type TransferRichContentProfile
  } from '../transfer/transfer-rich-content-driver';

  let { profile }: { profile: TransferRichContentProfile } = $props();
  const theme = { token: { motion: false } };
  let changed = $state(false);
  let targetKeys = $state<TransferKey[]>(['t']);
  let events = $state<unknown[]>([]);

  type Record = typeof transferRichContentRecords[number];
  const transferProps: TransferProps<Record> = $derived.by(() => {
    const titles = [
      [profile.localeTitles ? 'Locale ' : 'Local ', [sourceTitle, null, false, 0]],
      [0, [' ', targetTitle, true]]
    ];
    const actions = [['Move ', [moveText, false, 0]]];
    const more = [' ', [extraAction, null, 0]];

    return {
      dataSource: transferRichContentRecords,
      render: record => record.title,
      targetKeys,
      titles: profile.localeTitles ? undefined : titles,
      locale: { titles: profile.localeTitles ? titles : ['Ignored', 'Ignored'],
        itemUnit: 'record', itemsUnit: 'records' },
      selectAllLabels: profile.labelFallbacks
        ? changed ? [[], () => null] : [false, 0]
        : [selectionLabel, ['Destination ', [targetCount, false, 0]]],
      actions: profile.oneWay
        ? [...actions, more, [' ', [tailText, true]]]
        : [...actions, profile.labelFallbacks ? [] : ['Return ', [returnText, 0]], more],
      showSearch: { placeholder: 'Find records' },
      oneWay: profile.oneWay,
      onSearch: (direction, text) => events.push(['search', direction, text]),
      onSelectChange: (left, right) => events.push(['selection', left, right]),
      onChange: (keys, direction, moved) => {
        targetKeys = keys;
        events.push(['move', direction, moved, keys]);
      }
    };
  });

  /** Keeps the count supplied by Transfer alongside independently authored content. */
  function selectionLabel({ selectedCount, totalCount }: { selectedCount: number; totalCount: number; }) {
    return ['Checked ', [selectedCount, countDivider, totalCount, false]];
  }
</script>

{#snippet sourceTitle()}<strong data-transfer-content-part="source-title">{changed ? 'updated' : 'queue'}</strong>{/snippet}
{#snippet targetTitle()}<em data-transfer-content-part="target-title">{changed ? 'received' : 'destination'}</em>{/snippet}
{#snippet countDivider()}<strong data-transfer-content-part="count-divider">{' / '}</strong>{/snippet}
{#snippet targetCount()}<em data-transfer-content-part="target-count">{'size '}</em>{/snippet}
{#snippet moveText()}<strong data-transfer-content-part="move">{changed ? 'matching ' : 'selected '}</strong>{/snippet}
{#snippet returnText()}<em data-transfer-content-part="return">{'selected '}</em>{/snippet}
{#snippet extraAction()}<button type="button" data-transfer-content-part="extra"
  onclick={() => events.push(['extra'])}>Inspect selection</button>{/snippet}
{#snippet tailText()}<small data-transfer-content-part="tail">Tail</small>{/snippet}

<section id="transfer-content">
  <button type="button" id="transfer-content-revise" onclick={() => { changed = true; }}>Revise</button>
  <ConfigProvider locale={enUS} direction={profile.direction} {theme}>
    <Transfer {...transferProps} />
  </ConfigProvider>
  <output id="transfer-content-events">{JSON.stringify(events)}</output>
</section>
