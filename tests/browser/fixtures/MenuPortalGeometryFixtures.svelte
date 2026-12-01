<script lang="ts">
  import { ConfigProvider, enUS, Menu, type MenuItemType } from '@woodger/antd';
  import {
    menuPortalCases, menuPortalCss, menuPortalFrame, menuPortalPopup, menuPortalSpace
  } from './menu-portal-geometry-cases';

  const params = new URLSearchParams(typeof window === 'undefined' ? '' : location.search);
  const sample = menuPortalCases.find(entry => entry.name === params.get('sample'));
  const theme = params.has('native') ? undefined : { token: { motion: params.has('motion') } };
  let portal = $state<HTMLDivElement>();
  let selected = $state('');

  /** Resolves the fixture's explicit or inherited portal after the trigger mounts. */
  function getContainer() {
    return sample?.body ? document.body : portal ?? document.body;
  }

  const items: readonly MenuItemType[] = [{
    key: 'branch',
    label: 'Portal branch',
    popupClassName: 'portal-audit-submenu motion-audit-popup',
    popupStyle: (sample?.stretch ? 'width:72px;height:116px;' : menuPortalPopup)
      + (sample?.fixed ? 'position:fixed;margin-top:5px;' : ''),
    popupOffset: sample?.popupOffset,
    children: [{ key: 'leaf', label: 'Portal leaf' }, { key: 'other', label: 'Other leaf' }]
  }];
</script>

<svelte:head>
  {@html `<style>${menuPortalCss}</style>`}
</svelte:head>

{#if sample}
  <ConfigProvider {theme} locale={enUS} direction={sample.rtl ? 'rtl' : undefined}
    getPopupContainer={sample.provider ? getContainer : undefined}>
    <section id="menu-portal-geometry-fixture" style="height:1550px;">
      <output aria-label="Portal menu selection">{selected}</output>
      <div id="menu-portal-frame" style={menuPortalFrame + sample.frame}>
        <div style={menuPortalSpace}>
          <div bind:this={portal} id="menu-portal-target"
            style={sample.wrapper ?? 'position:absolute;inset:0;'}>
            <div id="menu-portal-host" style={`position:absolute;${sample.anchor}`}>
              <Menu {items} mode={sample.horizontal ? 'horizontal' : 'vertical'}
                triggerSubMenuAction="click"
                {...(sample.provider ? {} : { getPopupContainer: getContainer })}
                onClick={event => { selected = event.key; }} />
            </div>
          </div>
        </div>
      </div>
    </section>
  </ConfigProvider>
{/if}
