<script lang="ts">
  import { ConfigProvider, FloatButtonBackTop } from '@woodger/antd';
  import { createBackTopTargetProbe } from '../float-button/float-back-top-target-driver';

  const { target, onClick } = createBackTopTargetProbe();
  const theme = { token: { motion: false } };
  let visibilityHeight = $state(100);
  let mounted = $state(true);
</script>

<button id="back-target-rebind" data-target="a" type="button" onclick={() => { visibilityHeight = 20; }}>
  Rebind the scroll observer
</button>
<button id="back-target-remove" type="button" onclick={() => { mounted = false; }}>Remove BackTop</button>
<output id="back-target-log" hidden>[]</output>
{#each ['a', 'b'] as id (id)}
  <div id={`back-target-${id}`} style="
    height:100px;
    overflow:auto
  ">
    <div style="height:900px">Scroll area {id}</div>
  </div>
{/each}
<ConfigProvider {theme}>
  {#if mounted}
    <FloatButtonBackTop id="back-target-button" aria-label="Back to top"
      {target} {visibilityHeight} {onClick} duration={0} showProgress />
  {/if}
</ConfigProvider>
