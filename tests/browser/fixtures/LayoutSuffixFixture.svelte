<script lang="ts">
  import { untrack } from 'svelte';
  import { ConfigProvider, Layout, LayoutContent, LayoutFooter, LayoutHeader } from '@woodger/antd';
  import reference from '../../reference/ant-design-layout-suffix-reference.json';

  let { initial = 'default' }: { initial?: string } = $props();
  let selected = $state(untrack(() => initial));
  const profile = $derived(reference.cases.find(entry => entry.profile.id === selected)?.profile
    ?? reference.cases[0].profile);
  const root = { id: 'layout-suffix-root', suffixCls: 'ignored' };
  const theme = { token: { motion: false }, components: { Layout: {
    bodyBg: '#f4eaff', headerBg: '#223344', headerHeight: 64, headerPadding: '0 37px',
    footerBg: '#ddeeff', footerPadding: '14px 23px', siderBg: '#202637'
  } } };

  /** Supplies an own undefined value when that is the authored profile. */
  function sectionProps(index: number) {
    const { prefix, suffixes } = profile;
    if (suffixes) {
      return { prefixCls: prefix, suffixCls: suffixes[index] ?? undefined };
    }
    return { prefixCls: prefix };
  }
</script>

<section id="layout-suffix-fixture">
  <ConfigProvider prefixCls={profile.provider} {theme}>
    <Layout {...root}>
      <LayoutHeader id="layout-suffix-header" {...sectionProps(0)}>
        <input id="layout-suffix-draft" aria-label="Layout draft" />
      </LayoutHeader>
      <LayoutContent id="layout-suffix-content" {...sectionProps(1)}>content</LayoutContent>
      <LayoutFooter id="layout-suffix-footer" {...sectionProps(2)}>footer</LayoutFooter>
    </Layout>
  </ConfigProvider>

  {#each reference.cases as { profile }}
    <button type="button" data-layout-case={profile.id} onclick={() => { selected = profile.id; }}>
      {profile.id}
    </button>
  {/each}
</section>
