<script lang="ts">
  import { Avatar, ConfigProvider, AvatarGroup } from '@woodger/antd';
  import {
    avatarBrokenImage, avatarIconCases, avatarIconFixtureCss, avatarIconGroupSize, avatarIconProfiles,
    avatarIconTheme
  } from '../avatar/avatar-icon-prefix-driver';

  const query = typeof location === 'undefined' ? undefined : new URLSearchParams(location.search);
  const profile = avatarIconProfiles.find(entry => entry.id === query?.get('profile'))
    ?? avatarIconProfiles[0];
  const zeroRuntime = query?.has('zero-runtime') ?? false;
  const prefixCls = profile.id === 'local-rtl' ? profile.avatar : undefined;
  const theme = { ...avatarIconTheme, zeroRuntime };
  let namespace = $state(zeroRuntime ? 'anticon' : 'glyph');
  let activations = $state(0);
  let errors = $state(0);
</script>

<svelte:head>
  <svelte:element this={'style'}>{avatarIconFixtureCss}</svelte:element>
</svelte:head>

{#snippet mark(id: string, iconPrefix: string, inline: boolean)}
  <span class={['avatar-glyph-sample', iconPrefix]} data-avatar-glyph={id}
    style={inline ? 'margin:2px' : undefined}>
    <svg viewBox="0 0 12 12" width="1em" height="1em" focusable="false" aria-hidden="true">
      <circle cx="6" cy="6" r="5" />
    </svg>
  </span>
{/snippet}

<main id="avatar-icon-prefix-fixture" dir={profile.direction} data-avatar-icon-namespace={namespace}>
  <input id="avatar-icon-namespace" aria-label="Avatar icon namespace" bind:value={namespace} />
  <output id="avatar-icon-activations">{activations}</output>
  <output id="avatar-icon-errors">{errors}</output>
  <ConfigProvider prefixCls={profile.root} direction={profile.direction} iconPrefixCls={namespace}
    {theme} csp={{ nonce: 'avatar-icon-nonce' }}>
    {#each avatarIconCases as sample (sample.id)}
      {#snippet glyph()}
        {#if sample.kind === 'nested'}<span>{@render mark(sample.id, namespace, false)}</span>
        {:else}{@render mark(sample.id, sample.fixedPrefix ?? namespace, sample.kind === 'inline')}{/if}
      {/snippet}
      {#snippet source()}
        {#if sample.kind === 'source'}
          <button class={['avatar-glyph-sample', namespace]} data-avatar-glyph={sample.id}
            type="button" aria-label="Use source" onclick={() => { activations += 1; }}>A</button>
        {:else}{@render glyph()}{/if}
      {/snippet}
      {#snippet avatar()}
        <Avatar {prefixCls} size={sample.size} aria-label={`Avatar ${sample.id}`}
          data-avatar-icon-case={sample.id} icon={sample.kind === 'bare-source' ? undefined : glyph}
          src={sample.kind === 'source' || sample.kind === 'bare-source' ? source
            : sample.kind === 'failed-image' ? avatarBrokenImage : undefined}
          onError={() => { errors += 1; }} />
      {/snippet}
      {#if sample.kind === 'group'}
        <AvatarGroup {prefixCls} size={avatarIconGroupSize}>{@render avatar()}</AvatarGroup>
      {:else}{@render avatar()}{/if}
    {/each}
  </ConfigProvider>
</main>
