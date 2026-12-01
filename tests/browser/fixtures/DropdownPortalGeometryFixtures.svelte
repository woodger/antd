<script lang="ts">
  import { ConfigProvider, Dropdown, type DropdownMenuProps } from '@woodger/antd';
  import { dropdownPortalCases, dropdownPortalStyle } from './dropdown-portal-geometry-cases';

  const params = new URLSearchParams(typeof window === 'undefined' ? '' : location.search);
  const currentCase = dropdownPortalCases.find(entry => entry.name === params.get('sample'));
  if (!currentCase) throw new Error('Missing Dropdown portal geometry case');
  const sample = currentCase;

  const theme = params.has('native') ? undefined : { token: { motion: params.has('motion') } };
  const options = params.has('native') ? undefined : sample.options;
  const motionPlacement = params.get('motion');
  const sides = ['topLeft', 'bottomLeft', 'leftTop', 'rightTop'] as const;
  const placement = sides.find(side => side === motionPlacement) ?? options?.placement;
  const scopedWidth = params.has('scoped-width');
  const anchorStyle = [
    params.has('center') ? 'left:410px;top:288px;' : sample.anchor,
    scopedWidth ? '--fixture-dropdown-width:178.25px;' : undefined
  ].filter(Boolean).join('');
  const popupStyle = scopedWidth ? 'width:var(--fixture-dropdown-width);' : sample.styles;
  let target = $state<HTMLDivElement>();
  let selected = $state('');
  let changes = $state<string[]>([]);
  const menu: DropdownMenuProps = {
    items: [{ key: 'alpha', label: 'Alpha' }, { key: 'beta', label: 'Beta command' }],
    onClick: event => { selected = event.key; }
  };

  /** Returns the same portal throughout the interaction and rotation changes. */
  function getContainer() {
    return target ?? document.body;
  }
</script>

<svelte:head>
  {@html `<style>${dropdownPortalStyle}</style>`}
</svelte:head>

{#snippet trigger()}
  <div class="dropdown-portal-anchor" style={anchorStyle}>
    <Dropdown {...options} {menu} {placement} trigger={sample.point ? ['contextMenu'] : ['click']}
      getPopupContainer={sample.provider ? undefined : getContainer}
      classNames={{ root: 'dropdown-portal-popup motion-audit-popup' }}
      styles={{ root: popupStyle }} transitionName={params.get('transition') ?? undefined}
      onOpenChange={(open, info) => changes.push(`${info.source} ${open}`)}>
      <button type="button" id="dropdown-portal-trigger">Portal commands</button>
    </Dropdown>
  </div>
{/snippet}

<ConfigProvider direction={sample.rtl ? 'rtl' : 'ltr'} {theme}
  getPopupContainer={sample.provider ? getContainer : undefined}>
  <div id="dropdown-portal-geometry-fixture" data-wrap={sample.wrap || undefined}>
    <div id="dropdown-portal-frame" style={sample.frame}>
      <div id="dropdown-portal" bind:this={target} style={sample.portal}>
        {#if sample.anchoredInside}{@render trigger()}{/if}
      </div>
    </div>
    {#if !sample.anchoredInside}{@render trigger()}{/if}
    <output aria-label="Dropdown command">{selected}</output>
    <output aria-label="Dropdown open changes">{changes.join(', ')}</output>
  </div>
</ConfigProvider>
