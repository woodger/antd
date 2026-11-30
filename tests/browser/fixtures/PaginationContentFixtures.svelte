<script lang="ts">
  import { ConfigProvider, Pagination, type PaginationContent } from '@woodger/antd';

  let { simple }: { simple: boolean; } = $props();
  let phase = $state(0);
  let events = $state<[number, number][]>([]);
  let direction = $derived<'ltr' | 'rtl'>(simple ? 'rtl' : 'ltr');
  const goButton: PaginationContent = ['Go ', [mark, ' ', false, 0]];
  const prevIcon: PaginationContent = ['Prev ', [false, 0]];
  const nextIcon: PaginationContent = ['Next ', [next, ' ', 0]];
  const jumpPrevIcon: PaginationContent = ['Jump ', [false, 0]];
  const jumpNextIcon: PaginationContent = ['Forward ', [null, 0]];

  function change(page: number, size: number) {
    events = [...events, [page, size]];
  }
</script>

{#snippet mark()}<strong data-go-mark>{phase ? 'Second' : 'First'}</strong>{/snippet}
{#snippet next()}<em>{phase ? 'Item' : 'Page'}</em>{/snippet}

<button id="probe-update" type="button" onclick={() => { phase += 1; }}>Change labels</button>
<output id="probe-phase">{phase}</output>
<ConfigProvider {direction}>
  <Pagination total={200} defaultCurrent={10} showSizeChanger={false} {simple}
    showQuickJumper={{ goButton }} {prevIcon} {nextIcon} {jumpPrevIcon} {jumpNextIcon}
    onChange={change} />
</ConfigProvider>
<output id="probe-events">{JSON.stringify(events)}</output>
