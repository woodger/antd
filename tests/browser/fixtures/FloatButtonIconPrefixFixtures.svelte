<script lang="ts">
  import { ConfigProvider, FloatButton, FloatButtonBackTop, FloatButtonGroup } from '@woodger/antd';
  import { floatIconPosition, floatIconProfiles, floatIconTheme } from '../float-button/float-button-icon-prefix-driver';

  let { backTopInitiallyVisible = false } = $props();
  const params = typeof location === 'undefined' ? undefined : new URLSearchParams(location.search);
  const profile = floatIconProfiles.find(entry => entry.id === params?.get('profile'))
    ?? floatIconProfiles[0];
  const prefixCls = profile.id === 'local' ? profile.component : undefined;
  let namespace = $state('glyph');
  let events = $state<string[]>([]);
  let scroller = $state<HTMLDivElement>();

  /** Follows the fixture's scroll container when it becomes available in the browser. */
  function target() {
    return scroller ?? null;
  }

  /** Records the callbacks the owner receives during the interaction. */
  function record(event: string) {
    events = [...events, event];
  }
</script>

{#snippet authoredIcon()}<span data-float-authored class={namespace}>+</span>{/snippet}

<main id="float-button-icon-prefix-fixture" data-float-icon-namespace={namespace}>
  <input aria-label="Float icon prefix" bind:value={namespace} />
  <output id="float-icon-events">{JSON.stringify(events)}</output>
  <div id="float-icon-scroll" bind:this={scroller} style:height="100px" style:overflow="auto">
    <div style:height="600px">Scroll target</div>
  </div>
  <ConfigProvider prefixCls={profile.root} direction={profile.direction} iconPrefixCls={namespace}
    theme={floatIconTheme} csp={{ nonce: 'float-icon-nonce' }}>
    <FloatButton {prefixCls} style={floatIconPosition} aria-label="Floating button" />
    <FloatButton {prefixCls} style={floatIconPosition} aria-label="Authored icon" icon={authoredIcon} />
    <FloatButton {prefixCls} style={floatIconPosition} aria-label="Icon with text"
      icon={authoredIcon} shape="square" content="Go" />
    <FloatButtonGroup {prefixCls} trigger="click" placement="bottom" style={floatIconPosition}
      aria-label="Floating actions" onOpenChange={open => record(`open:${open}`)}>
      <FloatButton aria-label="Grouped action" />
    </FloatButtonGroup>
    <FloatButtonBackTop {prefixCls} {target} visibilityHeight={backTopInitiallyVisible ? 0 : 60}
      showProgress duration={0} style={floatIconPosition} aria-label="Scroll to top"
      onClick={() => record('back')} />
    <ConfigProvider iconPrefixCls="anticon">
      <FloatButton {prefixCls} style={floatIconPosition} aria-label="Default icon prefix" />
    </ConfigProvider>
    {#if params?.has('sibling')}
      <ConfigProvider iconPrefixCls="fixed">
        <FloatButton {prefixCls} style={floatIconPosition} styles={{ icon: { fontSize: '16px' } }}
          aria-label="Sibling icon">
          {#snippet icon()}
            <span class="fixed" data-float-icon-active>+</span>
            <span class={namespace} data-float-icon-other>+</span>
          {/snippet}
        </FloatButton>
      </ConfigProvider>
    {/if}
  </ConfigProvider>
</main>
