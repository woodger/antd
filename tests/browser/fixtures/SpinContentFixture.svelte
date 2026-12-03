<script lang="ts">
  import { ConfigProvider, Spin, enUS } from '@woodger/antd';
  import type { SpinContent } from '@woodger/antd';
  import { spinContentDelay } from '../spin/spin-content-driver';

  let spinning = $state(false);
  let revision = $state(0);

  const description = $derived<SpinContent>([`Loading ${revision}: `, [0, false, detail]]);
  const children = $derived<SpinContent>([`Draft ${revision}: `, [0, [draft, null, hint]]]);
  const progress = ['Waiting: ', [0, standalone, false]] as const;
</script>

{#snippet standalone()}<strong data-spin-fragment="standalone">{' checks'}</strong>{/snippet}
{#snippet detail()}<strong data-spin-fragment="description">{' records'}</strong>{/snippet}
{#snippet draft()}<input aria-label="Spin content draft" data-spin-fragment="draft"
  value="initial draft" />{/snippet}
{#snippet hint()}<span data-spin-fragment="hint">{' end'}</span>{/snippet}

<ConfigProvider locale={enUS} theme={{ token: { motion: false } }}>
  <main>
    <button type="button" onclick={() => { spinning = true; }}>Start composed Spin</button>
    <button type="button" onclick={() => { revision = 1; }}>Update composed Spin</button>
    <button type="button" onclick={() => { spinning = false; }}>Stop composed Spin</button>
    <section data-spin-content="standalone"><Spin description={progress} /></section>
    <section data-spin-content="empty"><Spin description={[]} children={[]} /></section>
    <section data-spin-content="zero"><Spin description={0} children={0} /></section>
    <section data-spin-content="draft">
      <Spin {spinning} delay={spinContentDelay} {description} {children} aria-label="Composed draft" />
    </section>
  </main>
</ConfigProvider>
