<script lang="ts">
  import { Button, Checkbox, ConfigProvider, type WaveEffectInfo } from '@woodger/antd';

  let prefixCls = $state('suite');
  let mounted = $state(true);
  let reports = $state<Record<string, unknown>[]>([]);

  const theme = {
    hashed: false,
    token: { colorPrimary: '#c52a91' },
    cssVar: { key: 'wave-prefix', prefix: 'wave-tokens' }
  };

  function showEffect(target: HTMLElement, { className, component, event, hashId }: WaveEffectInfo) {
    const effect = document.createElement('div');
    effect.className = className;
    effect.style.setProperty(`--${className}-color`, '#1255aa');
    target.append(effect);

    const { color, position, pointerEvents } = getComputedStyle(effect);
    reports.push({ className, component, type: event.type, hashId, target: target.id || null,
      privateTarget: target.classList.contains('ant-wave-target'), color, position, pointerEvents });
    effect.remove();
  }
</script>

<section id="wave-prefix-fixture">
  <button id="wave-prefix-rename" onclick={() => { prefixCls = 'fresh'; }}>Rename Wave owner</button>
  <button onclick={() => { prefixCls = 'literal:wave'; }}>Use a literal Wave prefix</button>
  <button onclick={() => { mounted = false; }}>Unmount Wave owner</button>
  {#if mounted}
    <ConfigProvider {prefixCls} {theme} csp={{ nonce: 'wave-prefix-nonce' }}>
      <div class={`${prefixCls}-wave-ready`}></div>
      <Button id="wave-prefix-button" prefixCls="leaf-btn" style="border-color:#1255aa">
        Wave owner button
      </Button>
      <Checkbox id="wave-prefix-checkbox">Wave owner checkbox</Checkbox>
      <ConfigProvider prefixCls="nested" wave={{ showEffect }}>
        <Checkbox id="wave-prefix-nested">Wave nested checkbox</Checkbox>
      </ConfigProvider>
      <ConfigProvider prefixCls="" wave={{ showEffect }}>
        <Button id="wave-prefix-custom" onClick={() => { prefixCls = 'latest'; }}>
          Wave inherited callback
        </Button>
      </ConfigProvider>
    </ConfigProvider>
    <ConfigProvider prefixCls="prebuilt" theme={{ zeroRuntime: true }}>
      <Button id="wave-prefix-prebuilt" prefixCls="ant-btn">Prebuilt Wave button</Button>
    </ConfigProvider>
  {/if}
  <output id="wave-prefix-reports">{JSON.stringify(reports)}</output>
</section>
