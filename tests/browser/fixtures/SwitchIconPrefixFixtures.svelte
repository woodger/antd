<script lang="ts">
  import { ConfigProvider, Switch } from '@woodger/antd';
  import { switchIconProfiles, switchIconTheme } from '../switch/switch-icon-prefix-driver';

  const params = typeof location === 'undefined' ? undefined : new URLSearchParams(location.search);
  const profile = switchIconProfiles.find(entry => entry.id === params?.get('profile'))
    ?? switchIconProfiles[0];
  const prefixCls = profile.id === 'local' ? profile.component : undefined;
  const theme = params?.has('zero-runtime') ? { ...switchIconTheme, zeroRuntime: true } : switchIconTheme;
  let namespace = $state('glyph');
  let reset = $state(false);
  let loading = $state(true);
  let events = $state<string[]>([]);

  /** Shows the owner callbacks in their actual order after loading ends. */
  function record(event: string) {
    events = [...events, event];
  }
</script>

<main id="switch-icon-prefix-fixture" data-switch-icon-namespace={namespace}>
  <input aria-label="Switch icon prefix" bind:value={namespace} />
  <output id="switch-icon-events">{JSON.stringify(events)}</output>
  <button type="button" onclick={() => { reset = true; }}>Use default icons</button>
  <button type="button" onclick={() => { loading = false; }}>Stop loading</button>
  <ConfigProvider prefixCls={profile.root} direction={profile.direction} iconPrefixCls={namespace}
    {theme} csp={{ nonce: 'switch-icon-nonce' }}>
    <ConfigProvider iconPrefixCls={reset ? 'anticon' : ''}>
      <Switch {prefixCls} {loading} aria-label="Medium switch" disabled={false}
        onChange={checked => record(`change:${checked}`)}
        onClick={checked => record(`click:${checked}`)} />
      <Switch {prefixCls} {loading} aria-label="Small switch" size="small" defaultChecked />
    </ConfigProvider>
  </ConfigProvider>
</main>
