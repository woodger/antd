<script lang="ts">
  import { AutoComplete, Cascader, CascaderPanel, ConfigProvider, Select, TreeSelect } from '@woodger/antd';
  import {
    iconPrefixProfiles, selectionIconHierarchy, selectionIconOptions
  } from '../config-provider/selection-icon-prefix-driver';

  const profileId = typeof location === 'undefined'
    ? undefined : new URLSearchParams(location.search).get('profile');
  const componentPrefix = iconPrefixProfiles.find(profile => profile.id === profileId)?.componentPrefix;
  const theme = { token: { motion: false } };
  const csp = { nonce: 'selection-icon-nonce' };
  let iconPrefix = $state('glyph');
  let portal: HTMLDivElement;

  /** Sends every popup to a container outside the provider's DOM subtree. */
  function popupContainer() {
    return portal;
  }
</script>

<style>
  section {
    width: 270px;
    margin-bottom: 7px;
  }
</style>

{#snippet authoredIcon()}<span class="authored-icon" aria-hidden="true">+</span>{/snippet}

<main id="selection-icon-prefix-fixture">
  <section id="outside" data-selection-icon-field>
    <Select loading options={selectionIconOptions} />
  </section>
  <button type="button" id="selection-icon-rename" onclick={() => { iconPrefix = 'moved'; }}>
    Rename icons
  </button>
  <ConfigProvider prefixCls={componentPrefix} iconPrefixCls={iconPrefix} {theme} {csp}
    getPopupContainer={popupContainer}>
    <section id="select" data-selection-icon-field>
      <Select mode="multiple" allowClear defaultValue={['alpha']} options={selectionIconOptions} />
    </section>
    <section id="loading" data-selection-icon-field>
      <Select loading defaultValue="alpha" options={selectionIconOptions} />
    </section>
    <section id="auto" data-selection-icon-field>
      <AutoComplete loading defaultValue="Alpha" allowClear options={selectionIconOptions} />
    </section>
    <section id="tree" data-selection-icon-field>
      <TreeSelect multiple loading allowClear defaultValue={['leaf']} treeData={selectionIconHierarchy} />
    </section>
    <section id="cascade" data-selection-icon-field>
      <Cascader multiple loading allowClear defaultValue={[[ 'alpha', 'leaf' ]]}
        options={selectionIconHierarchy} />
    </section>
    <section id="panel" data-selection-icon-field>
      <CascaderPanel options={selectionIconHierarchy} />
    </section>
    <section id="authored" data-selection-icon-field>
      <Select options={selectionIconOptions} suffixIcon={authoredIcon} />
    </section>
    <ConfigProvider iconPrefixCls="">
      <section id="inherit" data-selection-icon-field>
        <Select loading options={selectionIconOptions} />
      </section>
    </ConfigProvider>
    <ConfigProvider iconPrefixCls="local">
      <section id="override" data-selection-icon-field>
        <Select loading options={selectionIconOptions} />
      </section>
    </ConfigProvider>
    <ConfigProvider iconPrefixCls="anticon">
      <section id="reset" data-selection-icon-field>
        <Select loading options={selectionIconOptions} />
      </section>
    </ConfigProvider>
  </ConfigProvider>
  <div id="selection-icon-portal" data-selection-icon-field bind:this={portal}></div>
</main>
