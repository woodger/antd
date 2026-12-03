<script lang="ts">
  import { Card, ConfigProvider } from '@woodger/antd';
  import { cardActionProfiles, cardActionTheme } from '../card/card-action-icon-driver';

  const query = typeof location === 'undefined' ? undefined : new URLSearchParams(location.search);
  const profile = cardActionProfiles.find(entry => entry.id === query?.get('profile'))
    ?? cardActionProfiles[0];
  const zeroRuntime = query?.has('zero-runtime') ?? false;
  const theme = { ...cardActionTheme, zeroRuntime };
  let namespace = $state(zeroRuntime ? 'anticon' : 'glyph');
  let activations = $state(0);
</script>

{#snippet current()}
  <span class={namespace} data-card-action-kind="current">
    <button type="button" onclick={() => { activations += 1; }}>Apply action</button>
  </span>
{/snippet}
{#snippet previous()}<span class="glyph" data-card-action-kind="previous">Previous</span>{/snippet}
{#snippet standard()}<span class="anticon" data-card-action-kind="standard">Standard</span>{/snippet}
{#snippet link()}<a href="#details" data-card-action-kind="link">Details</a>{/snippet}
{#snippet nested()}<span class="inner-glyph" data-card-action-kind="nested">Nested</span>{/snippet}
{#snippet nestedCard()}
  <ConfigProvider iconPrefixCls="inner-glyph">
    <Card id="card-action-nested" actions={[nested, previous, standard]} />
  </ConfigProvider>
{/snippet}

<main id="card-action-icon-fixture" data-card-action-namespace={namespace}>
  <input id="card-action-namespace" aria-label="Card icon namespace" bind:value={namespace} />
  <output id="card-action-events">{activations}</output>
  <ConfigProvider prefixCls={profile.root} direction={profile.direction} iconPrefixCls={namespace}
    {theme} csp={{ nonce: 'card-action-nonce' }}>
    <Card id="card-action-surface" title="Actions" style="width:640px"
      prefixCls={profile.id === 'local-rtl' ? profile.card : undefined}
      actions={[current, previous, standard, link]}
      children={query?.has('nested') ? nestedCard : undefined} />
  </ConfigProvider>
</main>
