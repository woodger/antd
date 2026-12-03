<script lang="ts">
  import { ConfigProvider, Popconfirm } from '@woodger/antd';
  import { popconfirmIconProfiles, popconfirmIconTheme } from '../popconfirm/popconfirm-icon-prefix-driver';

  const params = typeof location === 'undefined' ? undefined : new URLSearchParams(location.search);
  const profile = popconfirmIconProfiles.find(entry => entry.id === params?.get('profile'))
    ?? popconfirmIconProfiles[0];
  const prefixCls = profile.id === 'local' ? profile.component : undefined;
  const theme = params?.has('zero-runtime')
    ? { ...popconfirmIconTheme, zeroRuntime: true } : popconfirmIconTheme;
  let namespace = $state('glyph');
  let mode = $state<'main' | 'authored' | 'reset'>(params?.has('isolation') ? 'authored' : 'main');
  let open = $state(true);
  let events = $state<string[]>([]);
  let finish: (() => void) | undefined;

  /** Reopens the same instance with a new authored or inherited icon. */
  function show(next: 'authored' | 'reset') {
    mode = next;
    open = true;
  }

  /** Keeps the action pending until the fixture owner settles it. */
  function startRemoval() {
    events = [...events, 'confirm'];
    return new Promise<void>(resolve => { finish = resolve; });
  }

  /** Records the close requested by a completed action. */
  function changeOpen(next: boolean) {
    events = [...events, `open:${next}`];
    open = next;
  }
</script>

{#snippet authored()}
  <span class={namespace} data-popconfirm-mark="matching">M</span><span class="own-mark"
    data-popconfirm-mark="plain">P</span>{#if params?.has('isolation')}<span class="anticon"
    data-popconfirm-mark="inactive">I</span>{/if}
{/snippet}

<main id="popconfirm-icon-prefix-fixture" data-popconfirm-icon-namespace={namespace}>
  <input aria-label="Popconfirm icon prefix" bind:value={namespace} />
  <output id="popconfirm-icon-events">{JSON.stringify(events)}</output>
  <button type="button" onclick={() => finish?.()}>Settle removal</button>
  <button type="button" onclick={() => show('authored')}>Show authored icons</button>
  <button type="button" onclick={() => show('reset')}>Show default icon prefix</button>
  <ConfigProvider prefixCls={profile.root} direction={profile.direction} iconPrefixCls={namespace}
    {theme} csp={{ nonce: 'popconfirm-icon-nonce' }}>
    <ConfigProvider iconPrefixCls={mode === 'reset' ? 'anticon' : ''}>
      <Popconfirm {prefixCls} {open} title="Confirm removal" description="This affects one item."
        icon={mode === 'authored' ? authored : undefined} okText="Remove item" cancelText="Keep item"
        onConfirm={startRemoval} onOpenChange={changeOpen}>
        <button type="button">Open confirmation</button>
      </Popconfirm>
    </ConfigProvider>
  </ConfigProvider>
</main>
