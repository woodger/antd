<script lang="ts">
  import { ConfigProvider, Rate } from '@woodger/antd';
  import { rateIconProfiles, rateIconTheme } from '../rate/rate-icon-prefix-driver';

  const params = typeof location === 'undefined' ? undefined : new URLSearchParams(location.search);
  const profile = rateIconProfiles.find(entry => entry.id === params?.get('profile'))
    ?? rateIconProfiles[0];
  const prefixCls = profile.id === 'local' ? profile.component : undefined;
  const theme = params?.has('zero-runtime') ? { ...rateIconTheme, zeroRuntime: true } : rateIconTheme;
  let namespace = $state('glyph');
  let events = $state<string[]>([]);

  /** Records which owner callbacks fire without taking control of the rating. */
  function record(event: string) {
    events = [...events, event];
  }
</script>

{#snippet authored()}<span class="authored-mark" data-rate-authored>+</span>{/snippet}

<main id="rate-icon-prefix-fixture" data-rate-icon-namespace={namespace}>
  <input aria-label="Rate icon prefix" bind:value={namespace} />
  <output id="rate-icon-events">{JSON.stringify(events)}</output>
  <ConfigProvider prefixCls={profile.root} direction={profile.direction} iconPrefixCls={namespace}
    {theme} csp={{ nonce: 'rate-icon-nonce' }}>
    <ConfigProvider iconPrefixCls="">
      <section id="rate-icon-half">
        <Rate {prefixCls} aria-label="Half rating" defaultValue={1.5} count={3} allowHalf
          onChange={value => record(`change:${value}`)}
          onKeyDown={event => record(`key:${event.defaultPrevented}`)} />
      </section>
      <section id="rate-icon-large">
        <Rate {prefixCls} aria-label="Large rating" size="large" count={1} disabled />
      </section>
      <section id="rate-icon-authored">
        <Rate {prefixCls} aria-label="Authored mark" count={1} character={authored} />
      </section>
    </ConfigProvider>
    <ConfigProvider iconPrefixCls="anticon">
      <section id="rate-icon-reset">
        <Rate {prefixCls} aria-label="Default star prefix" count={1} size="small" />
      </section>
    </ConfigProvider>
  </ConfigProvider>
</main>
