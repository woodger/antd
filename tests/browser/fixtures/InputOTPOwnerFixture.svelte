<script lang="ts">
  import { flushSync } from 'svelte';
  import { ConfigProvider, Form, FormItem, InputOTP, createForm, type InputOTPProps } from '@woodger/antd';
  import reference from '../../reference/ant-design-input-otp-owner-reference.json' with { type: 'json' };

  type Phase = 'input' | 'change' | 'focus' | 'format';
  const query = new URLSearchParams(globalThis.location?.search);
  const { scenario } = reference.profiles.find(entry => entry.scenario.id === query.get('profile'))
    ?? reference.profiles[0];
  const inForm = query.has('form');
  const theme = { token: { motion: false } };
  const wave = { disabled: true };
  const form = createForm({ initialValues: { code: '' } });

  let owner = $state({
    revision: 0, mounted: true, length: scenario.length ?? 3,
    value: scenario.value ?? null, notify: scenario.notify ?? true, disabled: false
  });
  let instance: { focus(): void; blur(): void; } | undefined = $state();
  let nativeElement: HTMLDivElement | undefined = $state();
  let formRef = $state(false);
  let events = $state<unknown[][]>([]);

  function revise(phase: Phase, revision: number, index?: number, cells?: string[]) {
    if (scenario.phase !== phase || (scenario.at !== undefined && scenario.at !== index)
      || (!scenario.repeat && revision !== 0)) {
      return;
    }

    const next = { ...owner, revision: owner.revision + 1 };
    switch (scenario.effect) {
      case 'unmount':
        next.mounted = false;
        break;
      case 'shrink':
        next.length = 3;
        break;
      case 'remove-handler':
        next.notify = false;
        break;
      case 'add-handler':
        next.notify = true;
        break;
      case 'value':
        next.value = scenario.nextValue ?? null;
        break;
      case 'disable':
        next.disabled = true;
        break;
      case 'mutate':
        if (cells) cells[2] = 'Z';
        break;
    }
    flushSync(() => { owner = next; });
  }

  const settings = $derived.by<InputOTPProps>(() => {
    const { revision, length, value, notify, disabled } = owner;
    return {
      length,
      value: value ?? undefined,
      disabled,
      'aria-label': 'Owner code',
      'data-revision': revision,
      onFocus(event) {
        const input = event.currentTarget;
        const index = Number(input.getAttribute('aria-label')?.split(' ').at(-1)) - 1;
        events.push(['focus', revision, index, input.isConnected]);
        revise('focus', revision, index);
      },
      onBlur(event) {
        const index = Number(event.currentTarget.getAttribute('aria-label')?.split(' ').at(-1)) - 1;
        events.push(['blur', revision, index]);
      },
      onInput(cells) {
        events.push(['input', revision, [...cells]]);
        revise('input', revision, undefined, cells);
      },
      onChange: notify ? code => {
        events.push(['change', revision, code]);
        revise('change', revision);
      } : undefined,
      formatter: scenario.phase === 'format' ? text => {
        if (text) {
          events.push(['format', revision, text]);
          revise('format', revision);
        }
        return text;
      } : undefined
    };
  });

  function readFormRef() {
    const group = document.querySelector('#otp-owner-fixture [aria-label="Owner code"]');
    const registered = form.getFieldInstance<{ nativeElement?: HTMLElement; }>('code');
    formRef = Boolean(group && registered?.nativeElement === group);
  }
</script>

<section id="otp-owner-fixture">
  <ConfigProvider {theme} {wave}>
    {#if owner.mounted}
      {#if inForm}
        <Form {form}>
          <FormItem name="code">
            <InputOTP {...settings} bind:this={instance} />
          </FormItem>
        </Form>
      {:else}
        <InputOTP {...settings} bind:this={instance} bind:nativeElement />
      {/if}
    {/if}
  </ConfigProvider>
  <button type="button" onclick={() => instance?.focus()}>Focus OTP</button>
  <button type="button" onclick={() => instance?.blur()}>Blur OTP</button>
  {#if inForm}
    <button type="button" onclick={readFormRef}>Read form ref</button>
    <button type="button" onclick={() => form.focusField('code')}>Focus form field</button>
    <output id="otp-owner-form-ref">{formRef}</output>
  {/if}
  <output id="otp-owner-state">{JSON.stringify(owner)}</output>
  <output id="otp-owner-events">{JSON.stringify(events)}</output>
  <output id="otp-owner-ref">{nativeElement?.isConnected ?? false}</output>
</section>
