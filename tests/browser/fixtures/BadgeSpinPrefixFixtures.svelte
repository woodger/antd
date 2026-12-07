<script lang="ts">
  import { Badge, ConfigProvider, type BadgeCountContext } from '@woodger/antd';
  import { badgeSpinCases, badgeSpinProfiles, badgeSpinTheme } from '../badge/badge-spin-prefix-driver';

  const query = typeof location === 'undefined' ? undefined : new URLSearchParams(location.search);
  const profile = badgeSpinProfiles.find(entry => entry.id === query?.get('profile'))
    ?? badgeSpinProfiles[0];
  const zeroRuntime = query?.has('zero-runtime') ?? false;
  const prefixCls = profile.id === 'local-rtl' ? profile.badge : undefined;
  const theme = { ...badgeSpinTheme, zeroRuntime };
  let namespace = $state(zeroRuntime ? 'anticon' : 'glyph');
  let activations = $state(0);
</script>

{#snippet glyph(iconPrefix: string, context: BadgeCountContext | undefined)}
  <span data-badge-spin-custom class={[context?.class, iconPrefix, `${iconPrefix}-spin`]}
    style={context?.style} style:display="inline-block" style:width="16px" style:height="16px">•</span>
{/snippet}

<main id="badge-spin-prefix-fixture" dir={profile.direction} data-badge-spin-namespace={namespace}>
  <input id="badge-spin-namespace" aria-label="Badge icon namespace" bind:value={namespace} />
  <output id="badge-spin-activations">{activations}</output>
  <ConfigProvider prefixCls={profile.root} direction={profile.direction} iconPrefixCls={namespace}
    {theme} csp={{ nonce: 'badge-spin-nonce' }}>
    <span data-badge-spin-case="plain">{@render glyph(namespace, undefined)}</span>
    {#each badgeSpinCases as sample (sample.id)}
      {@const spin = sample.fixedPrefix ?? namespace}
      {@const numeric = sample.kind === 'number' || sample.kind === 'dot'}
      {#snippet custom(context: BadgeCountContext)}{@render glyph(spin, context)}{/snippet}
      {#snippet anchor()}
        {#if sample.kind === 'number'}
          <button type="button" onclick={() => { activations += 1; }}>Count anchor</button>
        {:else}<span style:display="inline-block" style:width="56px">Anchor</span>{/if}
      {/snippet}
      <Badge {prefixCls} data-badge-spin-case={sample.id}
        count={numeric ? 7 : custom} dot={sample.kind === 'dot'}
        scrollNumberPrefixCls={sample.scrollNumberPrefixCls}
        classNames={numeric ? { indicator: `${spin}-spin` } : undefined}
        children={sample.kind === 'standalone' ? undefined : anchor} />
    {/each}
  </ConfigProvider>
</main>
