<script lang="ts">
  import { untrack } from 'svelte';
  import { Cascader, ConfigProvider } from '@woodger/antd';
  import { cascaderAlignmentCases, cascaderAlignmentOptions } from './cascader-alignment-cases';

  const query = new URLSearchParams(globalThis.location?.search);
  let {
    alignmentName = query.get('alignment') ?? undefined
  }: { alignmentName?: string } = $props();
  const alignment = untrack(() => cascaderAlignmentCases.find(entry => entry.name === alignmentName)
    ?? cascaderAlignmentCases[0]);
  let settings = $state.raw(alignment.initial);
  let changed = $state(false);

  function replaceSettings() {
    if (alignment.replacement) {
      settings = alignment.replacement;
      changed = true;
    }
  }
</script>

<ConfigProvider theme={{ token: { motion: false } }}>
  <section id="cascader-alignment-fixture" data-alignment-changed={changed}>
    <button type="button" onclick={replaceSettings}>Replace alignment</button>
    <div class="alignment-anchor">
      <Cascader
        {...settings}
        options={cascaderAlignmentOptions}
        style="width:100%"
        aria-label="Cascader alignment"
        open
        showSearch
        popupMatchSelectWidth
        classNames={({ props }) => ({
          root: untrack(() => props.popupAlign === settings.popupAlign
            && props.builtinPlacements === settings.builtinPlacements)
            ? 'alignment-props-match' : 'alignment-props-mismatch'
        })}
      />
    </div>
  </section>
</ConfigProvider>

<style>
  .alignment-anchor {
    position: absolute;
    left: 120px;
    top: 220px;
    width: 240px;
  }
</style>
