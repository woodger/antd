<script module lang="ts">
  export type StepsContentProfile = 'steps' | 'timeline';
</script>

<script lang="ts">
  import { ConfigProvider, Steps, Timeline } from '@woodger/antd';
  import type { StepsItem } from '@woodger/antd';

  let { profile }: { profile: StepsContentProfile; } = $props();
  let revision = $state(0);
  const theme = { token: { motion: false } };
  let items = $derived<readonly StepsItem[]>([
    {
      key: 'rich',
      title: [`Phase ${revision}: `, [0, false, title], '!'],
      subTitle: profile === 'steps' ? ['State ', [0, null, subtitle], '.'] : undefined,
      content: [`Details ${revision}: `, [0, content], 'end'],
      icon: [icon, [0, '+']]
    },
    { key: 'empty', title: 0, subTitle: profile === 'steps' ? false : undefined, content: '', icon: 0 },
    { key: 'missing', title: 'Missing content' }
  ]);
</script>

{#snippet title()}<strong data-step-content-fragment="title">Ready</strong>{/snippet}
{#snippet subtitle()}<em data-step-content-fragment="subtitle">queued</em>{/snippet}
{#snippet content()}<input aria-label="Step draft" value="initial draft" data-step-content-fragment="content" />{/snippet}
{#snippet icon()}<span data-step-content-fragment="icon">S</span>{/snippet}

<ConfigProvider {theme}>
  <main data-step-content-fixture={profile} data-step-content-revision={revision}>
    <button type="button" onclick={() => revision++}>Update step content</button>
    {#if profile === 'steps'}
      <Steps {items} responsive={false} />
    {:else}
      <Timeline {items} />
    {/if}
  </main>
</ConfigProvider>
