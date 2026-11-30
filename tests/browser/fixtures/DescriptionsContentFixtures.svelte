<script lang="ts">
  import { ConfigProvider, Descriptions, type DescriptionsItem } from '@woodger/antd';
  import type { Snippet } from 'svelte';
  import reference from './ant-design-descriptions-content-reference.json' with { type: 'json' };

  let { sample }: { sample: number; } = $props();
  const profile = $derived(reference.cases[sample].profile);
  const direction = $derived(profile.direction === 'rtl' ? 'rtl' : 'ltr');
  const layout = $derived(profile.layout === 'vertical' ? 'vertical' : 'horizontal');
  let phase = $state(0);
  let presses = $state(0);
  const items = $derived(details(phase ? secondName : firstName));

  /** Preserves each field key while the label content changes. */
  function details(name: Snippet): readonly DescriptionsItem[] {
    return [
      {
        key: 'name', label: ['Name ', [name, ' ', null, 0]],
        children: ['Draft ', [editor, false, 0]]
      },
      {
        key: 'type', label: ['Type ', [false, 0]], children: ['Internal ', [0]], span: 'filled'
      },
      { key: 'zero', label: [false, null], children: 0 }
    ];
  }
</script>

{#snippet firstTitle()}<em>First</em>{/snippet}
{#snippet secondTitle()}<em>Second</em>{/snippet}
{#snippet firstName()}<b>First</b>{/snippet}
{#snippet secondName()}<b>Second</b>{/snippet}
{#snippet editor()}<input aria-label="Project name" name="draft" defaultValue="Initial" />{/snippet}
{#snippet copy()}
  <button type="button" id="probe-copy" onclick={() => { presses += 1; }}>Copy</button>
{/snippet}

<button type="button" id="probe-update" onclick={() => { phase += 1; }}>Update labels</button>
<output id="probe-phase">{phase}</output>
<ConfigProvider {direction}>
  <form id="probe-form" onsubmit={event => event.preventDefault()}>
    <Descriptions class="probe-descriptions" {layout} bordered={profile.bordered} column={3}
      title={['Project ', [phase ? secondTitle : firstTitle, ' ', false, 0]]}
      extra={['Action ', [copy, ' ', null, 0]]} {items} />
  </form>
</ConfigProvider>
<output id="probe-presses">{presses}</output>
