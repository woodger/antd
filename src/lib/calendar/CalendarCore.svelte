<script lang="ts" generics="DateType">
  import '../style/base.css';
  import '../picker/date-picker.css';
  import './calendar.css';
  // Connects Calendar modes to the calendar adapter and selection state. The grid preserves the
  // cell order used by keyboard navigation and tabIndex.
  import { onDestroy, untrack, type Snippet } from 'svelte';
  import RenderContent from '../RenderContent.svelte';
  import CalendarHeader from './CalendarHeader.svelte';
  import { useConfig } from '../config-provider/config-context';
  import { useComponentTheme } from '../theme/theme-component.svelte';
  import { inlineStyleText } from '../style/inline-style-layers.engine';
  import { getCalendarPrefixCss } from './calendar-prefix.engine';
  import { useRuntimeStyles } from '../theme/theme-context.svelte';
  import ThemeScopeStyle from '../theme/ThemeScopeStyle.svelte';
  import {
    calendarDateDisabled,
    calendarFilledLocale,
    calendarLocale,
    calendarMonthDisabled,
    calendarRows,
    calendarSameDate,
    calendarSameMonth,
    calendarSameYear
  } from './calendar.engine';
  import type {
    CalendarCellRenderInfo,
    CalendarHeaderRenderInfo,
    CalendarMode,
    CalendarProps,
    CalendarSelectInfo,
    CalendarSemantic,
    CalendarSlots
  } from './calendar.types';
  import type { GenerateConfig } from '../picker/date-generate.types';

  let {
    generateConfig,
    value,
    defaultValue,
    mode,
    fullscreen = true,
    showWeek,
    validRange,
    disabledDate,
    onChange,
    onPanelChange,
    onSelect,
    locale,
    headerRender,
    cellRender,
    fullCellRender,
    class: className,
    rootClassName,
    style,
    prefixCls,
    classNames,
    styles,
    nativeElement = $bindable(),
    ...attributes
  }: CalendarProps<DateType> & { generateConfig: GenerateConfig<DateType>; } = $props();

  const config = useConfig();
  const componentTheme = useComponentTheme('Calendar');
  let prefix = $derived(config.getPrefixCls('picker', prefixCls));
  let calendarPrefix = $derived(`${prefix}-calendar`);
  const runtimeStyles = useRuntimeStyles();
  let prefixCss = $derived(runtimeStyles && getCalendarPrefixCss(prefix));
  let innerValue = $state.raw<DateType | undefined>(
    untrack(() => defaultValue || generateConfig.getNow())
  );
  let innerMode = $state<CalendarMode | undefined>('month');
  let actualValue = $derived(value !== undefined ? value : innerValue);
  let actualMode = $derived(mode !== undefined ? mode : innerMode);
  let panelType: 'month' | 'date' = $derived(actualMode === 'year' ? 'month' : 'date');
  let pickerValue = $state.raw(untrack(() => actualValue || generateConfig.getNow()));
  let previousValue = untrack(() => value);
  let previousMode = untrack(() => mode);
  let previousSelection = untrack(() => actualValue);
  let focusIndex = $state<number>();
  let destroyed = false;
  onDestroy(() => { destroyed = true; });

  let mergedLocale = $derived(calendarLocale(config.locale.calendar, locale));
  let filledLocale = $derived(calendarFilledLocale(mergedLocale.lang));
  let info = $derived({
    props: {
      ...attributes,
      value,
      defaultValue,
      mode,
      fullscreen,
      showWeek,
      validRange,
      disabledDate,
      onChange,
      onPanelChange,
      onSelect,
      locale,
      headerRender,
      cellRender,
      fullCellRender,
      class: className,
      rootClassName,
      style,
      prefixCls,
      classNames,
      styles,
      nativeElement
    }
  });
  const resolve = <SlotValue>(value: CalendarSemantic<DateType, SlotValue> | undefined) =>
    typeof value === 'function' ? value(info) : value;
  let contextClasses = $derived(resolve(config.calendar?.classNames) ?? {});
  let localClasses = $derived(resolve(classNames) ?? {});
  let contextStyles = $derived(resolve(config.calendar?.styles) ?? {});
  let localStyles = $derived(resolve(styles) ?? {});
  let rootStyle = $derived(inlineStyleText(
    componentTheme.style,
    contextStyles.root,
    config.calendar?.style,
    localStyles.root,
    style
  ) || undefined);
  let headerStyle = $derived(inlineStyleText(contextStyles.header, localStyles.header) || undefined);
  let bodyStyle = $derived(inlineStyleText(contextStyles.body, localStyles.body) || undefined);
  let contentStyle = $derived(inlineStyleText(contextStyles.content, localStyles.content) || undefined);
  let itemStyle = $derived(inlineStyleText(contextStyles.item, localStyles.item) || undefined);
  let itemContentStyle = $derived(
    inlineStyleText(contextStyles.itemContent, localStyles.itemContent) || undefined
  );
  let today = $derived.by(() => {
    // As in a React render, now updates with props, locale, and internal selection.
    void info;
    void mergedLocale;
    void actualValue;
    void actualMode;
    return generateConfig.getNow();
  });
  let rows = $derived.by(() => {
    let cellIndex = 0;
    const dates = calendarRows(
      pickerValue,
      actualMode === 'year' ? 'year' : 'month',
      filledLocale.locale,
      generateConfig
    );
    return dates.map(buildRow);

    // The index covers the whole grid, including the extra week number cell.
    function buildRow(row: DateType[]) {
      const rowCells = row.map(createDateCell);
      if (showWeek && panelType === 'date') {
        rowCells.unshift(createWeekCell(row[0]));
      }

      return rowCells.map(cell => ({ ...cell, index: cellIndex++ }));
    }

    function createDateCell(date: DateType, column: number) {
      return {
        date,
        key: String(column),
        week: false,
        disabled: panelType === 'date'
          ? calendarDateDisabled(date, validRange, disabledDate, generateConfig)
          : calendarMonthDisabled(date, validRange, disabledDate, generateConfig),
        selected: panelType === 'date'
          ? calendarSameDate(date, actualValue, generateConfig)
          : calendarSameMonth(date, actualValue, generateConfig),
        inView: panelType === 'month' || calendarSameMonth(date, pickerValue, generateConfig),
        isToday: panelType === 'date'
          ? calendarSameDate(date, today, generateConfig)
          : calendarSameMonth(date, today, generateConfig),
        title: generateConfig.locale.format(
          filledLocale.locale,
          date,
          // Rule 2: calendarFilledLocale always supplies both formats and preserves the PickerLocale type.
          panelType === 'date' ? filledLocale.fieldDateFormat! : filledLocale.fieldMonthFormat!
        )
      };
    }

    // The week number uses the first column's date and does not count as a selected cell.
    function createWeekCell(date: DateType) {
      return {
        date,
        key: 'week',
        week: true,
        disabled: calendarDateDisabled(date, validRange, disabledDate, generateConfig),
        selected: false,
        inView: false,
        isToday: false,
        title: `${filledLocale.week} ${generateConfig.locale.getWeek(filledLocale.locale, date)}`
      };
    }
  });
  let cells = $derived(rows.flat());
  let tabStop = $derived.by(() => {
    if (focusIndex !== undefined) {
      const focusedCell = cells[focusIndex];
      if (focusedCell && !focusedCell.disabled) {
        return focusIndex;
      }
    }

    const selectedCell = cells.find(cell => cell.selected && cell.inView && !cell.disabled);
    const targetCell = selectedCell
      ?? cells.find(cell => cell.inView && !cell.disabled)
      ?? cells.find(cell => !cell.disabled);
    return targetCell?.index;
  });
  let weekdays = $derived(filledLocale.shortWeekDays
    || generateConfig.locale.getShortWeekDays?.(filledLocale.locale) || []);
  let months = $derived(mergedLocale.lang.shortMonths
    || generateConfig.locale.getShortMonths?.(mergedLocale.lang.locale) || []);
  let firstWeekDay = $derived(generateConfig.locale.getWeekFirstDay(filledLocale.locale));

  $effect.pre(() => {
    if (value !== previousValue) innerValue = value;
    previousValue = value;

    if (mode !== previousMode) innerMode = mode;
    previousMode = mode;
  });

  $effect.pre(() => {
    const next = actualValue;

    if (next !== previousSelection && next) pickerValue = next;
    previousSelection = next;
  });

  function slotClass(slot: keyof CalendarSlots) {
    return [contextClasses[slot], localClasses[slot]].filter(Boolean).join(' ');
  }

  /** Retains the listeners for this selection through synchronous owner updates. */
  function select(next: DateType, source: CalendarSelectInfo['source']) {
    const previous = actualValue;
    const currentMode = actualMode;
    const currentPanel = panelType;
    const adapter = generateConfig;
    const notifyPanel = onPanelChange;
    const notifyChange = onChange;
    const notifySelection = onSelect;

    innerValue = next;

    if (!calendarSameDate(next, previous, adapter)) {
      const panelChanged = currentPanel === 'date'
        ? !calendarSameMonth(next, previous, adapter) : !calendarSameYear(next, previous, adapter);
      if (panelChanged) {
        notifyPanel?.(next, currentMode!);
      }

      notifyChange?.(next);
    }

    notifySelection?.(next, { source });
  }

  function changeMode(next: CalendarMode) {
    innerMode = next;
    onPanelChange?.(actualValue!, next);
  }

  function chooseCell(cell: typeof cells[number]) {
    if (cell.disabled) {
      return;
    }

    const next = cell.date;
    select(next, panelType);

    // PickerPanel moves the grid to the cell after notifying the owner.
    if (!destroyed) {
      pickerValue = next;
    }
  }

  function handleKeydown(event: KeyboardEvent, cell: typeof cells[number]) {
    if (event.target !== event.currentTarget) {
      return;
    }

    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      chooseCell(cell);
      return;
    }

    const columns = rows[0].length;
    const rowStart = Math.floor(cell.index / columns) * columns;
    const horizontal = config.direction === 'rtl' ? -1 : 1;
    const delta = event.key === 'ArrowLeft' ? -horizontal
      : event.key === 'ArrowRight' ? horizontal
        : event.key === 'ArrowUp' ? -columns : event.key === 'ArrowDown' ? columns : 0;
    let next = event.key === 'Home' ? rowStart
      : event.key === 'End' ? rowStart + columns - 1 : cell.index + delta;

    if (!delta && event.key !== 'Home' && event.key !== 'End') {
      return;
    }
    event.preventDefault();

    const step = next < cell.index ? -1 : 1;

    while (cells[next]?.disabled) next += delta || step;
    if (!cells[next]) {
      return;
    }

    focusIndex = next;
    nativeElement?.querySelector<HTMLElement>(`[data-calendar-position="${next}"]`)?.focus();
  }

  function cellInfo(date: DateType, originNode: Snippet): CalendarCellRenderInfo<DateType> {
    return {
      prefixCls: prefix,
      originNode,
      today,
      type: panelType,
      locale: panelType === 'date' ? filledLocale : mergedLocale.lang
    };
  }

  function headerInfo(): CalendarHeaderRenderInfo<DateType> {
    return {
      value: actualValue!,
      type: actualMode!,
      onChange: date => select(date, 'customize'),
      onTypeChange: changeMode
    };
  }

  function originText(date: DateType) {
    return panelType === 'date'
      ? generateConfig.locale.format(filledLocale.locale, date, filledLocale.cellDateFormat!)
      : filledLocale.monthFormat
        ? generateConfig.locale.format(filledLocale.locale, date, filledLocale.monthFormat)
        : months[generateConfig.getMonth(date)];
  }
</script>

<style>
  [data-calendar-position]:focus-visible {
    outline: 2px solid var(--ant-color-primary);
    outline-offset: -2px;
  }
  .week-name {
    position: absolute;
    width: 0;
    height: 0;
    overflow: hidden;
    opacity: 0;
  }
</style>

{#if prefixCss}<ThemeScopeStyle css={prefixCss} scope={`calendar-prefix:${prefix}`} />{/if}<div
  {...attributes}
  bind:this={nativeElement}
  data-ant-calendar-prefix={prefix}
  class={[
    calendarPrefix,
    componentTheme.className,
    fullscreen ? `${calendarPrefix}-full` : `${calendarPrefix}-mini`,
    config.direction === 'rtl' && `${calendarPrefix}-rtl`,
    config.calendar?.class,
    className,
    rootClassName,
    slotClass('root'),
    'ant-picker-calendar-css-var'
  ]}
  style={rootStyle}
>
  {#if typeof headerRender === 'function'}
    {@render headerRender(headerInfo())}
  {:else if headerRender}
    <RenderContent value={headerRender.render(headerInfo())} />
  {:else}
    <CalendarHeader
      prefixCls={calendarPrefix}
      value={actualValue || today}
      mode={actualMode}
      {fullscreen}
      {validRange}
      {generateConfig}
      locale={mergedLocale.lang}
      class={slotClass('header')}
      style={headerStyle}
      onChange={select}
      onModeChange={changeMode}
    />
  {/if}
  <div class={`${prefix}-panel`}>
    {#key panelType}
      <div class={[
        `${prefix}-${panelType}-panel`,
        showWeek && panelType === 'date' && `${prefix}-date-panel-show-week`
      ]}>
        <div class={[`${prefix}-body`, slotClass('body')]} style={bodyStyle}>
          <table
            role="grid"
            class={[`${prefix}-content`, slotClass('content')]}
            style={contentStyle}
            aria-label={generateConfig.locale.format(filledLocale.locale, pickerValue,
              panelType === 'date' ? filledLocale.fieldMonthFormat! : filledLocale.yearFormat!)}
          >
            {#if panelType === 'date'}
              <thead><tr>
                {#if showWeek}<th scope="col"><span class="week-name">{filledLocale.week}</span></th>{/if}
                {#each Array(7) as _, index}<th scope="col">{weekdays[(firstWeekDay + index) % 7]}</th>{/each}
              </tr></thead>
            {/if}
            <tbody>
              {#each rows as row}
                <tr>
                  {#each row as cell (cell.key)}
                    <td
                      role="gridcell"
                      data-calendar-position={cell.index}
                      title={cell.week ? undefined : cell.title}
                      aria-label={cell.title}
                      aria-selected={cell.week ? undefined : cell.selected}
                      aria-disabled={cell.disabled || undefined}
                      aria-current={!cell.week && panelType === 'date' && cell.isToday ? 'date' : undefined}
                      tabindex={tabStop === cell.index ? 0 : -1}
                      class={[
                        `${prefix}-cell`,
                        cell.week ? `${prefix}-cell-week` : slotClass('item'),
                        cell.disabled && `${prefix}-cell-disabled`,
                        cell.selected && `${prefix}-cell-selected`,
                        cell.inView && `${prefix}-cell-in-view`,
                        !cell.week && panelType === 'date' && cell.isToday && `${prefix}-cell-today`
                      ]}
                      style={cell.week ? undefined : itemStyle}
                      onclick={() => chooseCell(cell)}
                      onfocus={() => { focusIndex = cell.index; }}
                      onkeydown={event => handleKeydown(event, cell)}
                    >
                      {#if cell.week}
                        <div class={`${prefix}-cell-inner`}>{generateConfig.locale.getWeek(filledLocale.locale, cell.date)}</div>
                      {:else}
                        {#snippet originNode()}<div class={`${prefix}-cell-inner`}>{originText(cell.date)}</div>{/snippet}
                        {@const renderInfo = cellInfo(cell.date, originNode)}
                        {#if typeof fullCellRender === 'function'}
                          {@render fullCellRender(cell.date, renderInfo)}
                        {:else if fullCellRender}
                          <RenderContent value={fullCellRender.render(cell.date, renderInfo)} />
                        {:else}
                          <div class={[
                            `${prefix}-cell-inner ${calendarPrefix}-date`,
                            cell.isToday && `${calendarPrefix}-date-today`
                          ]}>
                            <div class={`${calendarPrefix}-date-value`}>{panelType === 'date'
                              ? String(generateConfig.getDate(cell.date)).padStart(2, '0')
                              : months[generateConfig.getMonth(cell.date)]}</div>
                            <div class={[`${calendarPrefix}-date-content`, slotClass('itemContent')]}
                              style={itemContentStyle}>
                              {#if typeof cellRender === 'function'}{@render cellRender(cell.date, renderInfo)}
                              {:else if cellRender}<RenderContent value={cellRender.render(cell.date, renderInfo)} />
                              {/if}
                            </div>
                          </div>
                        {/if}
                      {/if}
                    </td>
                  {/each}
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      </div>
    {/key}
  </div>
</div>
