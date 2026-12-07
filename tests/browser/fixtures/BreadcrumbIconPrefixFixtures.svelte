<script lang="ts">
  import { Breadcrumb, ConfigProvider } from '@woodger/antd';
  import {
    breadcrumbIconProfiles, breadcrumbIconTheme
  } from '../breadcrumb/breadcrumb-icon-prefix-driver';

  const query = typeof location === 'undefined' ? undefined : new URLSearchParams(location.search);
  const profile = breadcrumbIconProfiles.find(entry => entry.id === query?.get('profile'))
    ?? breadcrumbIconProfiles[0];
  const prebuilt = query?.has('zero-runtime') ?? false;
  const theme = prebuilt ? { zeroRuntime: true } : breadcrumbIconTheme;
  let namespace = $state(prebuilt ? 'anticon' : 'glyph');
  let events = $state<(string | number)[]>([]);
</script>

{#snippet title(id: string, label: string, iconPrefix: string)}
  <span class={iconPrefix} aria-hidden="true"><svg width="11" height="11" viewBox="0 0 11 11">
    <circle cx="5.5" cy="5.5" r="4" />
  </svg></span><span data-breadcrumb-icon-label={id}>{label}</span>
{/snippet}

{#snippet linkTitle()}{@render title('link', 'Guide', namespace)}{/snippet}
{#snippet menuTitle()}{@render title('menu', 'Menu', namespace)}{/snippet}
{#snippet legacyTitle()}{@render title('legacy', 'Legacy', 'anticon')}{/snippet}
{#snippet bareTitle()}
  <svg width="11" height="11" viewBox="0 0 11 11" aria-hidden="true">
    <circle cx="5.5" cy="5.5" r="4" />
  </svg><span data-breadcrumb-icon-label="bare">Bare SVG</span>
{/snippet}

<main id="breadcrumb-icon-fixture" data-breadcrumb-icon-namespace={namespace}>
  <input id="breadcrumb-icon-namespace" aria-label="Breadcrumb icon namespace" bind:value={namespace} />
  <output id="breadcrumb-icon-events">{JSON.stringify(events)}</output>
  <ConfigProvider prefixCls={profile.root} direction={profile.direction} iconPrefixCls={namespace}
    {theme} csp={{ nonce: 'breadcrumb-icon-nonce' }}>
    <Breadcrumb id="breadcrumb-icon-trail" aria-label="Path"
      prefixCls={profile.id === 'local-rtl' ? profile.trail : undefined} items={[
        { key: 'link', title: linkTitle, href: '#guide' },
        { key: 'menu', title: menuTitle, dropdownProps: { trigger: ['click'] }, menu: {
          items: [{ key: 'recent', label: 'Recent files' }],
          onClick: ({ key }) => { events = [...events, key]; }
        } },
        { key: 'legacy', title: legacyTitle, href: '#legacy' },
        { key: 'bare', title: bareTitle, href: '#bare' },
        { key: 'last', title: 'Current page' }
      ]} />
  </ConfigProvider>
</main>
