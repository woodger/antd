<script lang="ts">
  import { Button, Input, Slider, Tooltip, type GetProp, type GetProps, type GetRef } from '@woodger/antd';

  let input = $state<GetRef<typeof Input>>();
  let button = $state<GetRef<typeof Button>>();
  let tooltip = $state<GetRef<typeof Tooltip>>();
  const initial: GetProp<typeof Slider<true>, 'value'> = [20, 70];
  let value = $state<GetProps<typeof Slider<true>>['value']>(initial);
  const inputProps = { 'aria-label': 'Custom value' } satisfies GetProps<typeof Input>;
</script>

<Input {...inputProps} bind:this={input} />
<Slider range bind:value />
<Tooltip title="Focus the value field" bind:ref={tooltip}>
  <Button bind:nativeElement={button} onclick={() => input?.focus({ cursor: 'end' })}>
    Edit value
  </Button>
</Tooltip>
<output>{tooltip?.nativeElement === button ? 'Connected' : 'Waiting'}</output>
