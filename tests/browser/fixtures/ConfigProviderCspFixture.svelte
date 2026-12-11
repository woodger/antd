<script lang="ts">
  import { onMount } from 'svelte';
  import { Button, ConfigProvider, Modal, Tour, type ThemeConfig } from '@woodger/antd';
  import reference from './ant-design-config-provider-csp-reference.json';

  let { profile = 'nested', portal = 'default' }: {
    profile?: 'nested' | 'strict' | 'shadow' | 'tour';
    portal?: 'default' | 'body' | 'custom' | 'inline';
  } = $props();
  const [firstNonce, nextNonce] = reference.nonces;
  const theme: ThemeConfig = { token: { colorPrimary: '#237804', motion: false } };
  let nonce = $state<string | undefined>(firstNonce);
  let host = $state<HTMLDivElement>();
  let shadow = $state<ShadowRoot>();
  let open = $state(false);
  let tourTarget = $state<HTMLButtonElement>();
  let tourHost = $state<HTMLDivElement>();
  let tourMounted = $state(true);
  const tourSteps = [{ title: 'CSP Tour', target: () => tourTarget ?? null }];
  const tourContainers = {
    default: undefined,
    body: () => document.body,
    custom: () => tourHost ?? document.body,
    inline: false
  } as const;

  onMount(() => {
    if (host) shadow = host.attachShadow({ mode: 'open' });
  });
</script>

<ConfigProvider prefixCls="nonce-outer" csp={{ nonce }} {theme}>
  <Button id="outer" type="primary">Outer button</Button>
  <ConfigProvider prefixCls="nonce-inherit">
    <Button id="inherit" type="primary">Inherited button</Button>
  </ConfigProvider>
  {#if profile === 'nested'}
    <ConfigProvider prefixCls="nonce-override" csp={{ nonce: nextNonce }}>
      <Button id="override" type="primary">Override button</Button>
    </ConfigProvider>
    <ConfigProvider prefixCls="nonce-reset" csp={{}}>
      <Button id="reset" type="primary">Reset button</Button>
    </ConfigProvider>
  {/if}
  <button type="button" onclick={() => { nonce = nextNonce; }}>Change nonce</button>
  {#if profile === 'shadow'}
    <div bind:this={host}></div>
    {#if shadow}
      <button type="button" onclick={() => { open = true; }}>Open CSP dialog</button>
      <Modal bind:open title="CSP dialog" getContainer={shadow}>Shadow content</Modal>
    {/if}
  {/if}
  {#if profile === 'tour'}
    <ConfigProvider prefixCls="nonce-tour">
      <button type="button" bind:this={tourTarget}>Tour target</button>
      <button type="button" onclick={() => { open = true; }}>Open CSP Tour</button>
      <button type="button" onclick={() => { tourMounted = false; }}>Remove CSP Tour</button>
      <button type="button" onclick={() => { nonce = undefined; }}>Reset nonce</button>
      <div id="custom-tour-portal" bind:this={tourHost} style:position="relative"></div>
      {#if tourMounted}
        <Tour {open} onClose={() => { open = false; }} steps={tourSteps}
          getPopupContainer={tourContainers[portal]} />
      {/if}
      <div style:height="150vh"></div>
    </ConfigProvider>
  {/if}
</ConfigProvider>
