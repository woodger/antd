<script lang="ts">
  // Turns palette actions into edits to the color and gradient stops. Completing the gesture
  // reports the final color.
  import { onDestroy, untrack } from 'svelte';
  import { useConfig } from '../config-provider/config-context';
  import { AggregationColor } from '../color/color';
  import { ColorCore } from '../color/color-core.engine';
  import {
    calculatePickerColor, fillPickerColor, generateColor, getGradientPercentColor,
    getPickerColors, type ColorMode
  } from './color-picker.engine';
  import { colorPickerRuRU } from './color-picker.locale';
  import { connectSliderRangeDrag } from '../slider/slider-range.dom';
  import type { SliderDragInfo } from '../slider/slider-internal-context';
  import type { ColorPickerPanelProps } from './color-picker.types';
  import ColorPickerSlider from './ColorPickerSlider.svelte';
  import ColorPickerInputs from './ColorPickerInputs.svelte';
  import Segmented from '../segmented/Segmented.svelte';

  let { prefixCls, value, mode, modes, format, props, onChange, prepareComplete, onMode, onFormat,
    activeIndex = $bindable(0), dragging = $bindable(false) }: ColorPickerPanelProps = $props();
  const config = useConfig();
  let locale = $derived({ ...colorPickerRuRU, ...config.locale.colorPicker });
  let colors = $derived(getPickerColors(value));
  let lockedColor = $state.raw<AggregationColor | undefined>(untrack(() => value));
  let active = $derived(value.isGradient()
    ? dragging ? lockedColor : colors[activeIndex]?.color : value);
  let pickerColor = $state.raw(untrack(() => active ?? generateColor('#1677ff')));
  let picker = $derived(pickerColor.equals(active ?? null) ? active! : pickerColor);
  let previousHex = untrack(() => active?.toHexString());
  let forceSync = $state(0);
  let previousSync = 0;
  let colorList = $derived(colors.map(entry => ({
    percent: entry.percent, color: entry.color.toRgbString()
  })));
  let dragColors: { percent: number; color: string; }[] = [];
  let gesture: (() => void) | undefined;
  let alive = true;
  let select = $state<HTMLDivElement>();
  let handler = $state<HTMLButtonElement>();
  const hueColors = [
    ['rgb(255, 0, 0)', 0], ['rgb(255, 255, 0)', 17], ['rgb(0, 255, 0)', 33],
    ['rgb(0, 255, 255)', 50], ['rgb(0, 0, 255)', 67], ['rgb(255, 0, 255)', 83],
    ['rgb(255, 0, 0)', 100]
  ].map(([color, percent]) => ({ color: color as string, percent: percent as number }));

  $effect.pre(() => {
    void dragging;
    if (value.isGradient()) lockedColor = colors[activeIndex]?.color;
  });

  $effect.pre(() => {
    const hex = active?.toHexString();
    if (hex !== previousHex || forceSync !== previousSync) {
      pickerColor = active ?? generateColor('#1677ff');
      previousHex = hex;
      previousSync = forceSync;
    }
  });

  onDestroy(() => {
    alive = false;
    gesture?.();
  });

  function fill(color: AggregationColor | ColorCore, info?: {
    type?: 'hue' | 'alpha'; value?: number;
  }) {
    return fillPickerColor(value, mode, activeIndex, color, info);
  }

  function changePicker(color: AggregationColor | ColorCore, info?: {
    type?: 'hue' | 'alpha'; value?: number;
  }) {
    const next = fill(color, info);
    pickerColor = next.isGradient() ? next.getColors()[activeIndex].color : next;
    onChange(next, 'drag');
  }

  // Palette completion uses the selected stop and the callback from the start of the gesture.
  function preparePickerCompletion() {
    const base = value;
    const currentMode = mode;
    const index = activeIndex;
    const finish = prepareComplete();

    return (candidate: AggregationColor | ColorCore) => {
      finish(fillPickerColor(base, currentMode, index, candidate));
      if (alive) forceSync++;
    };
  }

  function completePicker(color: AggregationColor | ColorCore) {
    const finish = preparePickerCompletion();
    finish(color);
  }

  function handlePalette(event: PointerEvent) {
    if (!alive) return;

    const surface = select;
    if (!surface) return;

    event.preventDefault();
    event.stopPropagation();
    gesture?.();
    handler?.focus();
    if (!alive) return;

    const finish = preparePickerCompletion();
    const atPointer = (point: PointerEvent) => {
      const bounds = surface.getBoundingClientRect();
      return calculatePickerColor(picker,
        (point.clientX - bounds.left) / bounds.width, (point.clientY - bounds.top) / bounds.height);
    };
    let candidate = atPointer(event);
    changePicker(candidate);
    if (!alive) return;

    gesture = connectSliderRangeDrag(surface, event, point => {
      candidate = atPointer(point);
      changePicker(candidate);
    }, () => {
      gesture = undefined;
      finish(candidate);
    }, () => { gesture = undefined; });
  }

  function handlePaletteKey(event: KeyboardEvent) {
    const hsb = picker.toHsb();
    const horizontal = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    const vertical = event.key === 'ArrowUp' ? 1 : event.key === 'ArrowDown' ? -1 : 0;
    if (!horizontal && !vertical) {
      return;
    }
    event.preventDefault();
    const candidate = calculatePickerColor(picker,
      hsb.s + horizontal / 100, 1 - hsb.b - vertical / 100);
    const next = generateColor(candidate);
    const finish = preparePickerCompletion();
    changePicker(next);
    finish(next);
  }

  function handleDragStart(info: SliderDragInfo) {
    dragColors = [...colorList];
    if (info.rawValues.length > colorList.length) {
      dragColors.splice(info.draggingIndex, 0, {
        percent: info.draggingValue,
        color: getGradientPercentColor(colorList, info.draggingValue)
      });
    }
    dragging = true;
    onChange(generateColor([...dragColors].sort((a, b) => a.percent - b.percent)), 'drag');
  }

  function handleDragChange(info: SliderDragInfo) {
    const next = [...dragColors];
    if (info.deleteIndex !== undefined && info.deleteIndex !== -1) {
      next.splice(info.deleteIndex, 1);
    }
    else {
      next[info.draggingIndex] = { ...next[info.draggingIndex], percent: info.draggingValue };
      next.sort((a, b) => a.percent - b.percent);
    }
    onChange(generateColor(next), 'drag');
  }

  function completeGradient(values: number[]) {
    const next = generateColor(colorList);
    const index = activeIndex >= values.length ? values.length - 1 : undefined;
    const finish = prepareComplete();

    finish(next);
    if (!alive) return;

    if (index !== undefined) activeIndex = index;
    dragging = false;
  }

  function deletePoint(index: number) {
    const next = [...colorList];
    next.splice(index, 1);
    const color = generateColor(next);
    onChange(color, 'delete');
  }

  function handleClear() {
    const current = props;
    if (value.cleared || current.disabled) {
      return;
    }
    const notify = current.onClear;
    const next = generateColor({ ...value.toHsb(), a: 0 });
    next.cleared = true;
    onChange(next);
    notify?.call(current);
  }
</script>

<style>
  .color-picker-palette { touch-action: none; }
  .color-picker-point {
    padding: 0;
    color: inherit;
    font: inherit;
  }
  .color-picker-point:focus-visible {
    outline: 2px solid var(--ant-color-primary);
    outline-offset: 2px;
  }
  .color-picker-clear {
    padding: 0;
    background: transparent;
  }
</style>

  {#if props.allowClear || modes.length > 1}
    <div class={`${prefixCls}-operation`}>
      {#if modes.length > 1}
        <Segmented bind:value={() => mode, () => {}} size="small" name="" options={modes.map(value => ({ value,
          label: value === 'single' ? locale.singleColor : locale.gradientColor }))}
          onChange={next => onMode(next as ColorMode)} />
      {/if}
      {#if props.allowClear}
        <button type="button" class={[`${prefixCls}-clear`, 'color-picker-clear']}
          aria-label="Clear color" disabled={props.disabled} onclick={handleClear}></button>
      {/if}
    </div>
  {/if}
  {#if mode === 'gradient'}
    <ColorPickerSlider {prefixCls} colors={colorList} value={colorList.map(entry => entry.percent)}
      max={100} gradient {activeIndex} onActive={index => { activeIndex = index; }}
      onDragStart={handleDragStart} onDragChange={handleDragChange} onKeyDelete={deletePoint}
      onChangeComplete={completeGradient} />
  {/if}
  <div class={`${prefixCls}-panel`}>
    <!-- svelte-ignore a11y_no_static_element_interactions (The two-dimensional palette delegates keyboard events to the native button handler.) -->
    <div bind:this={select} class={[`${prefixCls}-select`, 'color-picker-palette']}
      onpointerdown={handlePalette}>
      <div class={`${prefixCls}-palette`} style="position:relative">
        <div style={`position:absolute;`
          + `left:${picker.toHsb().s * 100}%;`
          + `top:${(1 - picker.toHsb().b) * 100}%;`
          + `z-index:1;`
          + `transform:translate(-50%,-50%)`}>
          <button bind:this={handler} type="button" aria-label="Saturation and brightness"
            class={[`${prefixCls}-handler`, 'color-picker-point']}
            style={`background-color:${picker.toRgbString()}`} onkeydown={handlePaletteKey}></button>
        </div>
        <div class={`${prefixCls}-saturation`}
          style={`background-color:hsl(${picker.toHsb().h},100%,50%);`
            + `background-image:linear-gradient(0deg,#000,transparent),linear-gradient(90deg,#fff,hsla(0,0%,100%,0))`}></div>
      </div>
    </div>
    <div class={`${prefixCls}-slider-container`}>
      <div class={[`${prefixCls}-slider-group`, props.disabledAlpha && `${prefixCls}-slider-group-disabled-alpha`]}>
        <ColorPickerSlider {prefixCls} colors={hueColors} value={[picker.toHsb().h]} max={359}
          pointColor={`hsl(${picker.toHsb().h},100%,50%)`}
          onChange={values => changePicker(new ColorCore(picker.toHsb()).setHue(values[0]),
            { type: 'hue', value: values[0] })}
          onChangeComplete={values => completePicker(new ColorCore(picker.toHsb()).setHue(values[0]))} />
        {#if !props.disabledAlpha}
          <ColorPickerSlider {prefixCls} value={[picker.toHsb().a * 100]} max={100}
            colors={[{ percent: 0, color: 'rgba(255,0,4,0)' },
              { percent: 100, color: new ColorCore(picker.toHsb()).setA(1).toRgbString() }]}
            pointColor={picker.toRgbString()}
            onChange={values => changePicker(new ColorCore(picker.toHsb()).setA(values[0] / 100),
              { type: 'alpha', value: values[0] })}
            onChangeComplete={values => completePicker(new ColorCore(picker.toHsb()).setA(values[0] / 100))} />
        {/if}
      </div>
      <div class={`${prefixCls}-color-block`}><div class={`${prefixCls}-color-block-inner`}
        style={`background:${picker.toRgbString()}`}></div></div>
    </div>
  </div>
  <ColorPickerInputs {prefixCls} value={active ?? generateColor('#000')} {format}
    disabledAlpha={props.disabledAlpha} disabledFormat={props.disabledFormat}
    onFormatChange={onFormat} onChange={color => onChange(fill(color))} />
