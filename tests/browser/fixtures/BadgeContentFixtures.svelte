<script lang="ts">
  import { Badge, ConfigProvider, type BadgeProps } from '@woodger/antd';
  import reference from './ant-design-badge-content-reference.json' with { type: 'json' };

  let { profile, only }: { profile: string; only?: string; } = $props();
  const { labels, detail, status, statusDetail } = reference.settings;
  const theme = { token: { motion: false } };
  const classNames = { indicator: 'probe-badge-indicator' };
  const styles = { indicator: { outlineOffset: 2 } };
  let phase = $state(0);
  let live = $derived(phase === 0 ? 0 : 1);
  let rows = $derived(only ? reference.settings.cases.filter(id => id === only)
    : reference.settings.cases);
  let options = $derived<Record<string, Pick<BadgeProps, 'count' | 'status' | 'text' | 'dot'>>>({
    rich: { count: phase === 2 ? null : [labels[live], [false, null, countDetail, [' ', 0]]] },
    zero: { count: [0] },
    overflow: { count: [125] },
    empty: { count: [] },
    sparse: { count: [null, [false]] },
    dot: { count: [labels[live], [false, null, countDetail, [' ', 0]]], dot: true },
    status: { status: 'processing',
      text: [status[live], [null, statusLabel, [' ', 0]]] }
  });
</script>

{#snippet countDetail()}<b data-probe-count>{detail[live]}</b>{/snippet}
{#snippet statusLabel()}<i data-probe-status>{statusDetail[live]}</i>{/snippet}

<button id="probe-update" type="button" onclick={() => { phase += 1; }}>Change content</button>
<output id="probe-phase">{phase}</output>
<ConfigProvider {theme}>
  <div style="margin: 100px">
    {#each rows as id (id)}
      {#if profile === 'wrapped'}
        <Badge {...options[id]} data-probe-badge={id} {classNames} {styles}>
          {#snippet children({ count, descriptionId })}
            <button type="button" data-probe-owner={id} data-numeric-count={count}
              aria-describedby={descriptionId}>Owner {id}</button>
          {/snippet}
        </Badge>
      {:else}
        <Badge {...options[id]} data-probe-badge={id} {classNames} {styles} />
      {/if}
    {/each}
  </div>
</ConfigProvider>
