<script lang="ts">
  import {
    ConfigProvider, Flex, Layout, LayoutContent, LayoutFooter, LayoutHeader, LayoutSider,
    Space, SpaceAddon, SpaceCompact, type SpaceConfig
  } from '@woodger/antd';
  import FlexCustomRoot from './FlexCustomRoot.svelte';
  import flexCase from './ant-design-flex-css-object-reference.json';
  import spaceCase from './ant-design-space-css-object-reference.json';
  import layoutCase from './ant-design-layout-css-object-reference.json';

  let { kind }: { kind: 'flex' | 'space' | 'layout'; } = $props();
  let phase = $state(0);
  let flexRef = $state<HTMLElement>();
  const flexStyle = $derived(flexCase.settings.phases[phase]);
  const spaceStyles = $derived(spaceCase.settings.phases[phase]);
  const layoutStyles = $derived(layoutCase.settings.phases[phase]);
  const [column, row] = spaceCase.settings.provider.size;
  const spaceConfig: SpaceConfig = { ...spaceCase.settings.provider, size: [column, row] };
</script>

{#snippet editor()}
  <input id="probe-editor" aria-label="Draft" value="Seed" />
{/snippet}

{#snippet addon()}
  <SpaceAddon id="probe-addon" style={spaceStyles.addon}>Addon</SpaceAddon>
{/snippet}

<button type="button" id="probe-update" disabled={phase >= 2} onclick={() => phase += 1}>
  Update styles
</button>
<output id="probe-phase">{phase}</output>
<ConfigProvider
  flex={flexCase.settings.provider}
  space={spaceConfig}
  layout={layoutCase.settings.provider}
  theme={{ token: { motion: false } }}
>
  {#if kind === 'flex'}
    <Flex
      id="probe-flex"
      component={FlexCustomRoot}
      label="Styled"
      bind:nativeElement={flexRef}
      {...flexCase.settings.props}
      style={flexStyle}
    >
      {@render editor()}
    </Flex>
    <output id="probe-ref">{flexRef?.id ?? ''}</output>
    <Flex id="probe-preset" gap="small" style={flexStyle}>Preset</Flex>
  {:else if kind === 'space'}
    <Space
      id="probe-space"
      items={[{ key: 'edit', children: editor }, { key: 'next', children: 'Next' }]}
      style={spaceStyles.style}
      wrap
      separator="·"
      classNames={{ item: 'probe-item', separator: 'probe-separator' }}
      styles={({ props }) => {
        const size = Array.isArray(props.size) ? props.size.join('/') : String(props.size);
        return {
          ...spaceStyles.styles,
          root: { ...spaceStyles.styles.root, '--probe-size': size }
        };
      }}
    />
    <SpaceCompact id="probe-compact" style={spaceStyles.compact} items={['First', addon]} />
  {:else}
    <Layout id="probe-layout" hasSider style={layoutStyles.style}>
      <LayoutHeader id="probe-header" style={layoutStyles.header}>Header</LayoutHeader>
      <LayoutSider
        id="probe-sider"
        {...layoutCase.settings.props}
        collapsible
        style={layoutStyles.sider}
        zeroWidthTriggerStyle={layoutStyles.zero}
        classNames={{ body: 'probe-body' }}
        styles={() => layoutStyles.styles}
      >
        {@render editor()}
      </LayoutSider>
      <LayoutContent id="probe-content" style={layoutStyles.content}>Content</LayoutContent>
      <LayoutFooter id="probe-footer" style={layoutStyles.footer}>Footer</LayoutFooter>
    </Layout>
  {/if}
</ConfigProvider>
