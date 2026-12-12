<script lang="ts">
  import { ConfigProvider, Tag, CheckableTag } from '@woodger/antd';
  import { tagIconProfiles, tagIconTheme } from '../tag/tag-icon-prefix-driver';

  const params = typeof location === 'undefined' ? undefined : new URLSearchParams(location.search);
  const profile = tagIconProfiles.find(entry => entry.id === params?.get('profile'))
    ?? tagIconProfiles[0];
  const prefixCls = profile.id === 'local' ? profile.component : undefined;
  const theme = params?.has('zero-runtime') ? { ...tagIconTheme, zeroRuntime: true } : tagIconTheme;
  let namespace = $state('glyph');
  let reset = $state(false);
  const activePrefix = $derived(reset ? 'anticon' : namespace);
  let closes = $state(0);
  let checked = $state(true);

  /** Cancels the first close so the same control can receive a second key. */
  function close(event: MouseEvent) {
    closes += 1;
    if (closes === 1) {
      event.preventDefault();
    }
  }
</script>

{#snippet bare()}
  <svg width="18" height="16" viewBox="0 0 24 24"><circle cx="12" cy="12" r="7" /></svg>
{/snippet}

{#snippet wrapped()}
  <span class={activePrefix}>
    <svg width="13" height="13" viewBox="0 0 24 24"><circle cx="12" cy="12" r="7" /></svg>
  </span>
{/snippet}

<main id="tag-icon-prefix-fixture" data-tag-icons={activePrefix}>
  <input aria-label="Tag icon prefix" bind:value={namespace} />
  <button type="button" onclick={() => { reset = true; }}>Use default icons</button>
  <output id="tag-icon-closes">{closes}</output>
  <ConfigProvider prefixCls={profile.root} direction={profile.direction} iconPrefixCls={namespace}
    {theme} csp={{ nonce: 'tag-icon-nonce' }}>
    <ConfigProvider iconPrefixCls={reset ? 'anticon' : ''}>
      <Tag id="tag-icon-close" {prefixCls} closable={{ 'aria-label': 'Remove preview' }}
        onClose={close}>Preview</Tag>
      <Tag id="tag-icon-wrapped" {prefixCls} icon={wrapped}>Wrapped icon</Tag>
      <Tag id="tag-icon-bare" {prefixCls} icon={bare}>Bare SVG</Tag>
      <CheckableTag id="tag-icon-checkable" {prefixCls} icon={bare} {checked}
        onChange={value => { checked = value; }}>Checked tag</CheckableTag>
    </ConfigProvider>
  </ConfigProvider>
</main>
