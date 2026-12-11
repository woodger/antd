<script lang="ts">
  import type { Snippet } from 'svelte';
  import {
    ConfigProvider, Rate, Tooltip, type RateCharacterInfo, type RateCharacterRenderer,
    type RateStarRenderer
  } from '@woodger/antd';
  import type { RateRenderCall, RateRenderDirection } from '../rate/rate-computed-render-driver';

  let { direction, disabled = false, observe }: {
    direction: RateRenderDirection;
    disabled?: boolean;
    observe?: (call: RateRenderCall) => void;
  } = $props();
  let phase = $state(0);
  let output = $state<HTMLOutputElement>();
  const calls: RateRenderCall[] = [];
  const events = $state<(number | string)[]>([]);
  const theme = { token: { motion: false } };
  const tooltips = ['Automatic one', 'Automatic two', 'Automatic three', 'Automatic four'];

  /** Записывает один вызов вычислителя с данными текущего рендера. */
  function record(slot: 'character' | 'star', info: RateCharacterInfo) {
    const call: RateRenderCall = [
      slot, info.index, info.count, info.value ?? null, info.focused, info.allowHalf, info.disabled,
      info.prefixCls, typeof info.onHover === 'function' && typeof info.onClick === 'function'
    ];
    calls.push(call);
    observe?.(call);
  }

  const character: RateCharacterRenderer = {
    render(info) {
      record('character', info);
      if (info.index === 2) {
        return undefined;
      }

      return [`r${phase}/${info.index + 1}:${info.value}/`, [false, 0, glyph]];
    }
  };
  const characterRender: RateStarRenderer = {
    render(original, info) {
      record('star', info);
      if (phase === 0 && info.index === 2) {
        return null;
      }
      if (info.index === 0 && phase !== 1) {
        return { star: {
          class: [original.star.class, 'copied-rate-star'],
          style: { outlineOffset: 4 },
          'data-rate-copy': '',
          onclick: () => { events.push('copy click'); }
        } };
      }
      if (info.index === 1) {
        const star = phase === 2 ? { 'data-rate-wrapped-copy': '' } : undefined;
        return [{ wrap: wrapped, star }, [false, null]];
      }
      if (info.index === 3) {
        return [replacement, [false, 0]];
      }

      return original;
    }
  };

  /** Публикует журнал отдельным действием без записи в состояние рендерера. */
  function publishTrace() {
    if (output) {
      output.textContent = JSON.stringify(calls.splice(0));
    }
  }
</script>

{#snippet glyph()}<b data-rate-glyph>!</b>{/snippet}
{#snippet replacement()}<li aria-hidden="true" data-rate-replacement>Replacement</li>{/snippet}
{#snippet wrapped(original: Snippet)}
  <Tooltip title="Wrapped rating" mouseEnterDelay={0} mouseLeaveDelay={0} style="display:contents;">
    {@render original()}
  </Tooltip>
{/snippet}

<button id="computed-rate-next" type="button" onclick={() => { phase++; }}>Change rating</button>
<button id="computed-rate-publish" type="button" onclick={publishTrace}>Read render trace</button>
<output id="computed-rate-phase" hidden>{phase}</output>
<output id="computed-rate-events" hidden>{JSON.stringify(events)}</output>
<output id="computed-rate-call-log" hidden bind:this={output}></output>
<ConfigProvider {theme} {direction}>
  <Rate
    aria-label="Computed rating"
    defaultValue={1.5}
    count={phase === 2 ? 4 : 3}
    allowHalf
    {disabled}
    {tooltips}
    {character}
    {characterRender}
    onChange={value => { events.push(value); }}
  />
</ConfigProvider>
