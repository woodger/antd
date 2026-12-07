<script lang="ts">
  import { Button, ConfigProvider, Dropdown, Menu, Tabs } from '@woodger/antd';
  import { dropdownIconItems, menuIconOverflowItems, menuIconProfiles, menuIconTheme }
    from '../menu/menu-icon-prefix-driver';

  const params = typeof location === 'undefined' ? undefined : new URLSearchParams(location.search);
  const profile = menuIconProfiles.find(entry => entry.id === params?.get('profile'))
    ?? menuIconProfiles[0];
  const prefixCls = profile.id === 'local' ? profile.menu : undefined;
  const dropdownPrefix = profile.id === 'local' ? profile.dropdown : undefined;
  const buttonPrefix = params?.has('canonical-button') ? 'ant-btn' : undefined;
  const csp = { nonce: 'menu-icon-nonce' };
  const tabItems = menuIconOverflowItems.map(item => ({ ...item, children: 'Tab panel' }));
  let namespace = $state('glyph');
  let request = $state('');
  let portals = $state<HTMLDivElement>();

  /** Connects the current popup to a container outside the provider's markup. */
  function getPopupContainer() {
    return portals ?? document.body;
  }
</script>

{#snippet mark(field: string, prefix: string)}
  <span class={`${prefix} own-mark`} data-menu-icon-mark={field}>+</span>
{/snippet}
{#snippet authored(field: string, iconPrefix: string, collapsed = false)}
  {#snippet glyph()}{@render mark(field, iconPrefix)}{/snippet}
  <Menu {prefixCls} mode="inline" inlineCollapsed={collapsed}
    items={[{ key: 'item', label: 'A command', itemIcon: glyph }]} />
{/snippet}
{#snippet branchIcon()}{@render mark('branch', namespace)}{/snippet}
{#snippet triggerIcon()}
  <span class={`${namespace} ${namespace}-down`} data-authored-down>+</span>
{/snippet}
{#snippet overflow(name: string)}
  <section id={`menu-icons-${name}`} style:width="240px">
    <Menu {prefixCls} mode="horizontal" items={menuIconOverflowItems} />
  </section>
{/snippet}

<main id="menu-icon-prefix-fixture" data-menu-icon-prefix-value={namespace}>
  <input id="menu-icon-prefix-value" aria-label="Menu icon prefix" value={namespace}
    oninput={event => { namespace = event.currentTarget.value; }} />
  <output id="menu-icon-command">{request}</output>
  <div id="menu-icon-portals" bind:this={portals}></div>
  <ConfigProvider theme={menuIconTheme} prefixCls={profile.root} direction={profile.direction}
    iconPrefixCls={namespace} {getPopupContainer} {csp}>
    {@render overflow('horizontal')}
    <ConfigProvider iconPrefixCls="anticon">{@render overflow('reset')}</ConfigProvider>
    <section id="menu-icons-tabs" style:width="240px"><Tabs items={tabItems} /></section>
    {@render authored('inline', namespace)}
    {@render authored('collapsed', namespace, true)}
    <ConfigProvider iconPrefixCls="">{@render authored('inherited', namespace)}</ConfigProvider>
    <ConfigProvider iconPrefixCls="local">{@render authored('local', 'local')}</ConfigProvider>
    <Menu {prefixCls} mode="vertical" openKeys={['branch']} items={[
      { key: 'branch', label: 'Permanent branch', children: [
        { key: 'leaf', label: 'Permanent leaf', itemIcon: branchIcon }
      ] }
    ]} />
    <section id="menu-icons-dropdown">
      <Dropdown prefixCls={dropdownPrefix} trigger="click" menu={{
        items: dropdownIconItems, triggerSubMenuAction: 'click', onClick: info => { request = info.key; }
      }}>
        <Button prefixCls={buttonPrefix} icon={triggerIcon}>Commands</Button>
      </Dropdown>
    </section>
  </ConfigProvider>
</main>
