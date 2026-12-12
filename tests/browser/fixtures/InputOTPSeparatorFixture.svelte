<script lang="ts">
  import {
    ConfigProvider, InputOTP, type InputOTPProps, type InputOTPSeparatorContent
  } from '@woodger/antd';
  import {
    otpSeparatorClasses, otpSeparatorProvider, otpSeparatorStyles
  } from '../input/input-otp-separator-driver';

  type Mode = 'all' | 'indexed' | 'rich' | 'omit' | 'static';
  let length = $state(4);
  let mode = $state<Mode>('all');
  let revision = $state(0);
  let events = $state<(['input', string[]] | ['change', string])[]>([]);

  function composed(): InputOTPSeparatorContent {
    return [0, [false, undefined, draft, piece], ` /${revision}`];
  }

  function indexed(index: number): InputOTPSeparatorContent {
    if (index === 1) {
      return composed();
    }
    return index === 2 ? [] : null;
  }

  const separators = {
    all: composed,
    indexed,
    rich: () => piece,
    omit: false,
    static: [0, [false, staticPiece], ' /Static']
  } satisfies Record<Mode, InputOTPProps['separator']>;
</script>

{#snippet piece(index: number)}<b data-gap-piece={index}>{index}</b>{/snippet}
{#snippet staticPiece()}<b data-gap-piece="static">static</b>{/snippet}
{#snippet draft(index: number)}
  <input data-gap-draft={index} aria-label={`Gap draft ${index}`} defaultValue="Draft" />
{/snippet}

<button id="separator-refresh" type="button" onclick={() => { revision++; }}>refresh</button>
<button id="separator-indexed" type="button" onclick={() => { mode = 'indexed'; }}>indexed</button>
<button id="separator-shorten" type="button" onclick={() => { length = 2; }}>shorten</button>
<button id="separator-grow" type="button" onclick={() => { length = 4; }}>grow</button>
<button id="separator-rich" type="button" onclick={() => { mode = 'rich'; }}>rich</button>
<button id="separator-omit" type="button" onclick={() => { mode = 'omit'; }}>omit</button>
<button id="separator-restore" type="button" onclick={() => { mode = 'static'; }}>restore</button>
<ConfigProvider otp={otpSeparatorProvider}>
  <InputOTP id="separator-otp" aria-label="Separator code" {length} defaultValue="12"
    classNames={otpSeparatorClasses} styles={otpSeparatorStyles} separator={separators[mode]}
    onInput={cells => { events.push(['input', cells]); }}
    onChange={code => { events.push(['change', code]); }} />
</ConfigProvider>
<output id="separator-events" hidden>{JSON.stringify(events)}</output>
