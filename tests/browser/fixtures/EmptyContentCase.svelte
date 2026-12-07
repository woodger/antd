<script lang="ts">
  import { ConfigProvider, Empty } from '@woodger/antd';
  import type { EmptyConfig, EmptyProps } from '@woodger/antd';

  let updated = $state(false);
  let hasDraft = $state(true);
  const empty = { image: ['Provider ', [illustration, 0, false]] } satisfies EmptyConfig;
  const props = $derived<EmptyProps>({
    image: updated ? ['Local ', [localIllustration, 0]] : null,
    description: [updated ? 'Updated ' : 'No ', [description, ' ', 0, null]],
    children: [updated ? 'Ready ' : 'Draft ', [0, false, [draft, remove]]]
  });
</script>

{#snippet illustration()}<a href="#empty-image" data-empty-fragment="illustration">Illustration</a>{/snippet}
{#snippet localIllustration()}<em data-empty-fragment="local">Illustration</em>{/snippet}
{#snippet description()}<strong data-empty-fragment="description">records</strong>{/snippet}
{#snippet draft()}{#if hasDraft}<input data-empty-fragment="draft" aria-label="Empty draft"
  value="initial draft" />{/if}{/snippet}
{#snippet remove()}<button type="button" data-empty-fragment="remove"
  onclick={() => { hasDraft = false; }}>Remove draft</button>{/snippet}

<main data-empty-content-fixture>
  <button type="button" onclick={() => { updated = true; }}>Update Empty content</button>
  <ConfigProvider {empty}><Empty {...props} /></ConfigProvider>
</main>
