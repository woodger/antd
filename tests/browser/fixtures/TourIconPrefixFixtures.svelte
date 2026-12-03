<script lang="ts">
  import { ConfigProvider, enUS, Tour } from '@woodger/antd';
  import {
    tourIconProfiles, tourIconSteps, tourIconStyles, tourIconTheme
  } from '../tour/tour-icon-prefix-driver';

  const params = typeof location === 'undefined' ? undefined : new URLSearchParams(location.search);
  const profile = tourIconProfiles.find(entry => entry.id === params?.get('profile'))
    ?? tourIconProfiles[0];
  const prefixCls = profile.id === 'local' ? profile.component : undefined;
  const theme = params?.has('zero-runtime') ? { ...tourIconTheme, zeroRuntime: true } : tourIconTheme;
  let namespace = $state('glyph');
  let mode = $state<'main' | 'authored' | 'reset'>('main');
  let open = $state(true);
  let events = $state<string[]>([]);

  /** Reopens the same Tour with a different owner context. */
  function show(next: 'authored' | 'reset') {
    mode = next;
    open = true;
  }

  /** Records the step index supplied by Tour before the owner closes the panel. */
  function close(current: number) {
    events = [...events, `${mode}:${current}`];
    open = false;
  }
</script>

{#snippet closeMark()}<span class="authored-close" data-tour-authored>×</span>{/snippet}

<main id="tour-icon-prefix-fixture" data-tour-icon-namespace={namespace}>
  <input aria-label="Tour icon prefix" bind:value={namespace} />
  <output id="tour-icon-events">{JSON.stringify(events)}</output>
  <button type="button" onclick={() => show('authored')}>Show authored close</button>
  <button type="button" onclick={() => show('reset')}>Show default icon prefix</button>
  <ConfigProvider prefixCls={profile.root} direction={profile.direction} iconPrefixCls={namespace}
    {theme} locale={enUS} csp={{ nonce: 'tour-icon-nonce' }}>
    <ConfigProvider iconPrefixCls={mode === 'reset' ? 'anticon' : ''}
      tour={mode === 'authored' ? { closeIcon: closeMark } : undefined}>
      <Tour {prefixCls} {open} current={mode === 'main' ? 1 : 0} steps={tourIconSteps}
        mask={false} closable={mode === 'authored' ? { 'aria-label': 'Dismiss guide' } : undefined}
        styles={tourIconStyles} onClose={close} />
    </ConfigProvider>
  </ConfigProvider>
</main>
