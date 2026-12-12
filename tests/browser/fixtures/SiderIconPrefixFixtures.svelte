<script lang="ts">
  import { ConfigProvider, Layout, LayoutSider, type LayoutCollapseType } from '@woodger/antd';
  import {
    siderIconCases, siderIconFrameStyle, siderIconGridStyle, siderIconProfiles, siderIconTheme
  } from '../layout/sider-icon-prefix-driver';

  const params = typeof location === 'undefined' ? undefined : new URLSearchParams(location.search);
  const profile = siderIconProfiles.find(entry => entry.id === params?.get('profile'))
    ?? siderIconProfiles[0];
  const prefixCls = profile.id === 'local-rtl' ? profile.sider : undefined;
  const theme = {
    ...siderIconTheme, compact: profile.compact, zeroRuntime: params?.has('zero-runtime')
  };
  let namespace = $state('glyph');
  let events = $state<[string, boolean, LayoutCollapseType][]>([]);

  /** Records source and order for native collapse requests. */
  function record(id: string, collapsed: boolean, type: LayoutCollapseType) {
    events = [...events, [id, collapsed, type]];
  }
</script>

{#snippet authoredTrigger()}
  <svg data-authored-sider-icon width="11" height="11" viewBox="0 0 11 11">
    <circle cx="5.5" cy="5.5" r="4" />
  </svg>
{/snippet}

<main id="sider-icon-fixture" data-sider-icon-namespace={namespace}>
  <input id="sider-icon-namespace" aria-label="Sider icon namespace" bind:value={namespace} />
  <output id="sider-icon-events">{JSON.stringify(events)}</output>
  <ConfigProvider prefixCls={profile.root} direction={profile.direction} iconPrefixCls={namespace}
    {theme} csp={{ nonce: 'sider-icon-nonce' }}>
    <div style:display={siderIconGridStyle.display}
      style:grid-template-columns={siderIconGridStyle.gridTemplateColumns}
      style:gap={siderIconGridStyle.gap}>
      {#each siderIconCases as { id, width, collapsedWidth, reverseArrow, defaultCollapsed } (id)}
        <Layout style={siderIconFrameStyle}>
          <LayoutSider {prefixCls} id={`sider-icon-${id}`} collapsible
            {width} {collapsedWidth} {reverseArrow} {defaultCollapsed}
            trigger={id === 'authored' ? authoredTrigger : undefined}
            onCollapse={(next, type) => record(id, next, type)}>
            {#if id === 'normal'}<input id="sider-icon-draft" aria-label="Sidebar draft" />{/if}
          </LayoutSider>
        </Layout>
      {/each}
    </div>
  </ConfigProvider>
</main>
