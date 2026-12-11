<script lang="ts">
  import { untrack } from 'svelte';
  import { InputNumber, type InputNumberProps } from '@woodger/antd';
  import type { InputNumberFormatProfile } from '../input-number/input-number-format-settings-driver';

  let { profile }: { profile: InputNumberFormatProfile } = $props();
  let value = $state(untrack(() => profile.initial));
  let precision = $state<number>();
  let useFormatter = $state(false);
  let events = $state<(string | number | null)[][]>([]);

  /** Leaves the typed spelling visible until the current value is formatted. */
  const formatter: NonNullable<InputNumberProps<string | number>['formatter']> = (number, info) => {
    if (info.userTyping) return info.input;
    return number === '' ? 'Empty' : '$' + number;
  };

  /** Records the callback before a controlled owner accepts the new value. */
  function change(next: string | number | null) {
    events.push(['change', next]);
    if (profile.accept) value = next;
  }

  /** Applies both owner updates in one event so their ordering can be observed. */
  function assign(next: number | null) {
    value = next;
    precision = 2;
  }
</script>

<form onsubmit={event => event.preventDefault()}>
  <InputNumber aria-label="Draft number" name="number" {value} defaultValue={profile.defaultValue}
    stringMode={profile.stringMode} {precision} formatter={useFormatter ? formatter : undefined}
    changeOnBlur={!profile.keepOnBlur}
    onChange={change} onInput={text => events.push(['input', text])}
    onPressEnter={() => events.push(['enter'])} />
  <div hidden>
    <button id="format-precision" type="button" onclick={() => { precision = 2; }}>Set precision</button>
    <button id="format-formatter" type="button" onclick={() => { useFormatter = true; }}>Format</button>
    <button id="format-remove-formatter" type="button" onclick={() => { useFormatter = false; }}>
      Remove formatter
    </button>
    <button id="format-assign" type="button" onclick={() => assign(7.25)}>Assign value and precision</button>
    <button id="format-clear" type="button" onclick={() => assign(null)}>Clear value and set precision</button>
  </div>
  <button id="format-blur" type="button">Leave editor</button>
  <output id="format-events" hidden>{JSON.stringify(events)}</output>
</form>
