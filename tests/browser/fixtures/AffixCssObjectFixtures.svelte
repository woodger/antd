<script lang="ts">
  import { Affix, ConfigProvider } from '@woodger/antd';
  import { untrack } from 'svelte';
  import source from './ant-design-affix-css-object-reference.json' with { type: 'json' };

  let { initialPhase = 0, probeSSR = false }: {
    initialPhase?: number;
    probeSSR?: boolean;
  } = $props();
  const { settings } = source;
  const theme = { token: { motion: false } };
  let index = $state(untrack(() => initialPhase));
  let scroller = $state<HTMLDivElement>();
  let changes = $state<Array<boolean | undefined>>([]);

  /** The scroll host becomes available through the binding after mount. */
  function target() {
    if (probeSSR) throw new Error('Affix must not resolve the scroll host in SSR');

    return scroller ?? null;
  }
</script>

<section id="affix-css-object-fixture">
  <select aria-label="Affix style phase" bind:value={index}>
    {#each settings.phases as _, phaseIndex (phaseIndex)}
      <option value={phaseIndex}>{phaseIndex}</option>
    {/each}
  </select>
  <ConfigProvider {theme} affix={{ style: settings.provider }}>
    <div id="affix-object-scroll" style="
      position:relative;
      width:300px;
      height:190px;
      overflow:auto
    "
      bind:this={scroller}>
      <div style="height:48px"></div>
      <Affix id="affix-object-root" {target} offsetTop={5} style={settings.phases[index].style}
        onChange={value => { changes.push(value); }}>
        <input aria-label="Affix CSS draft" value="Initial draft"
          style="
            display:block;
            width:240px;
            height:24px;
            box-sizing:border-box
          " />
      </Affix>
      <div style="height:300px"></div>
    </div>
  </ConfigProvider>
  <output aria-label="Affix CSS changes">{JSON.stringify(changes)}</output>
</section>
