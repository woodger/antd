<script lang="ts">
  // Checkbox and Radio use native input while Table owns the state. Shift selection needs click
  // because DOM change carries no modifier keys.
  import { onDestroy, tick } from 'svelte';
  import Checkbox from '../checkbox/Checkbox.svelte';
  import Radio from '../radio/Radio.svelte';
  import { isolateRadioContext } from '../radio/radio-context';
  import type { CheckboxChangeEvent } from '../checkbox/checkbox.types';
  import type { RadioChangeEvent } from '../radio/radio.types';
  import type { TableSelectionControlProps } from './table.types';

  interface SelectionActivation {
    complete?: (checked: boolean) => void;
    notify?: TableSelectionControlProps['onChange'];
  }

  let {
    radio = false, checked, mixed = false, disabled, label, control = {}, prepareToggle
  }: {
    radio?: boolean;
    checked: boolean;
    mixed?: boolean;
    disabled: boolean;
    label: string;
    control?: TableSelectionControlProps;
    prepareToggle: (event: Event) => SelectionActivation['complete'];
  } = $props();

  isolateRadioContext();

  const {
    'aria-label': ariaLabel, disabled: _disabled, indeterminate: _indeterminate,
    onChange, onClick, value, ...attributes
  } = $derived(control);
  const radioValue = $derived(typeof value === 'string' || typeof value === 'number'
    || typeof value === 'boolean' ? value : undefined);
  let input = $state<HTMLInputElement>();
  let activation = $state.raw<SelectionActivation>();
  // A click callback can disable the control before the browser sends its change.
  const inputDisabled = $derived(disabled && activation === undefined);
  let activationTimer: ReturnType<typeof setTimeout> | undefined;

  onDestroy(() => clearTimeout(activationTimer));

  /** The click listener can replace the owner before the browser dispatches change. */
  function prepareActivation(event: Event): SelectionActivation {
    return { notify: onChange, complete: prepareToggle(event) };
  }

  function handleClick(event: MouseEvent & { currentTarget: HTMLInputElement; }) {
    if (!disabled) {
      activation = prepareActivation(event);
      clearTimeout(activationTimer);
      activationTimer = setTimeout(() => { activation = undefined; }, 0);
    }

    event.stopPropagation();
    onClick?.(event);
  }

  // The child control does not override the accepted value with its own checked state.
  function keepOwnerValue() {}

  // The native group named by name clears the old selection before the owner decides.
  function restoreRadioPeer(element: HTMLInputElement) {
    const table = element.closest('table');
    if (!table || !element.name) {
      return;
    }

    const peers = table.querySelectorAll<HTMLInputElement>(
      'input[data-ant-table-selection-radio][aria-checked="true"]'
    );
    for (const peer of peers) {
      if (peer.name === element.name && peer.form === element.form && peer.closest('table') === table) {
        peer.checked = true;
        return;
      }
    }
  }

  // The browser has already toggled the native input while the owner decides whether to accept the key.
  async function restoreInput(element: HTMLInputElement | undefined) {
    await tick();
    if (!element || element !== input || !element.isConnected) {
      return;
    }

    element.checked = checked;
    if (!radio) {
      element.indeterminate = mixed;
    }
    else if (!checked) {
      restoreRadioPeer(element);
    }
  }

  function handleChange(change: CheckboxChangeEvent | RadioChangeEvent) {
    const pending = activation;
    const element = input;
    activation = undefined;
    clearTimeout(activationTimer);

    try {
      const { complete, notify } = pending ?? prepareActivation(change.nativeEvent);
      complete?.(change.target.checked);
      notify?.(change);
    }
    finally {
      void restoreInput(element);
    }
  }
</script>

{#if radio}
  <Radio
    {...attributes}
    bind:inputElement={input}
    bind:checked={() => checked, keepOwnerValue}
    data-ant-table-selection-radio=""
    value={radioValue}
    disabled={inputDisabled}
    aria-label={ariaLabel ?? label}
    onClick={handleClick}
    onChange={handleChange}
  />
{:else}
  <Checkbox
    {...attributes}
    skipGroup
    bind:inputElement={input}
    bind:checked={() => checked, keepOwnerValue}
    bind:indeterminate={() => mixed, keepOwnerValue}
    {value}
    disabled={inputDisabled}
    aria-label={ariaLabel ?? label}
    onClick={handleClick}
    onChange={handleChange}
  />
{/if}
