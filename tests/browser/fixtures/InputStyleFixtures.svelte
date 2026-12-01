<script lang="ts">
  import {
    ConfigProvider, enUS, Input, InputPassword, InputSearch, InputOTP, TextArea
  } from '@woodger/antd';
  import boundaries from './ant-design-input-style-boundaries-reference.json' with { type: 'json' };
  import reference from './ant-design-input-style-reference.json' with { type: 'json' };

  const query = new URLSearchParams(globalThis.location?.search);
  let { profile = query.get('profile') ?? 'input' }: { profile?: string } = $props();
  const { settings } = reference;
  let phase = $state(0);
  let autoSize = $state(false);
  let authored = $derived(settings.state[phase]);
  let decorated = $derived(profile.endsWith('affixed') || profile === 'password' || profile === 'search');
  const provider = { style: settings.providerStyle, styles: () => settings.providerSlots };
  const delegatedInput = {
    style: { width: 180 },
    styles: { root: { '--skipped': 'ancestor' }, input: { borderRadius: 7 } }
  };
  const classes = {
    root: 'probe-root', input: 'probe-input', textarea: 'probe-textarea',
    prefix: 'probe-prefix', suffix: 'probe-suffix', clear: 'probe-clear', count: 'probe-count',
    separator: 'probe-separator', button: { root: 'probe-button', icon: 'probe-button-icon' }
  };
  let common = $derived({
    defaultValue: 'first', name: 'draft', 'aria-label': 'Editor',
    classNames: classes,
    allowClear: decorated, showCount: decorated,
    styles: () => authored.slots, style: authored.style
  });
  let withAffix = $derived({
    ...common,
    prefix: decorated ? 'prefix' : undefined,
    suffix: decorated ? 'suffix' : undefined
  });
</script>

<ConfigProvider locale={enUS}
  input={profile === 'input' || profile === 'input-affixed' ? provider
    : ['password', 'search', 'otp'].includes(profile) ? delegatedInput : undefined}
  textArea={profile.startsWith('textarea') ? provider : undefined}
  inputPassword={profile === 'password' ? provider : undefined}
  inputSearch={profile === 'search' ? provider : undefined}
  otp={profile === 'otp' ? provider : undefined}
>
  <section id="input-style-fixture">
    <select aria-label="Style phase" bind:value={phase}>
      {#each settings.state as state, index (state)}
        <option value={index}>{index}</option>
      {/each}
    </select>
    <form id="probe-form">
      {#if profile === 'mixed-password'}
        <ConfigProvider
          input={{ style: '--field-fallback:ancestor;outline-width:8px' }}
          inputPassword={{
            style: 'display:inline-block;display:future-layout;color:rgb(11,22,33) !important',
            styles: { input: 'padding-left:9px;padding-left:invalid' }
          }}
        >
          <InputPassword aria-label="Mixed editor" class="probe-root"
            style={{ width: 200, color: 'red' }}
            styles={{ root: { '--field-fallback': undefined, outlineWidth: undefined },
              input: { opacity: 0 } }} />
        </ConfigProvider>
      {:else if profile === 'sizing'}
        <TextArea aria-label="Sizing editor" defaultValue="one line" {autoSize}
          style={{ width: 230, height: 72, resize: 'vertical' }}
          styles={{ textarea: { lineHeight: '20px' } }} />
        <button type="button" onclick={() => { autoSize = !autoSize; }}>Toggle autoSize</button>
      {:else if profile === 'shorthand'}
        <Input aria-label="Editor" style={boundaries.settings.inputStyle[phase]} />
      {:else if profile.startsWith('textarea')}
        <TextArea {...common} />
      {:else if profile === 'password'}
        <InputPassword {...withAffix} />
      {:else if profile === 'search'}
        <InputSearch {...withAffix} />
      {:else if profile === 'otp'}
        <InputOTP aria-label="OTP editor" length={3} separator="-" defaultValue="123"
          classNames={classes} styles={() => authored.slots} style={authored.style} />
      {:else}
        <Input {...withAffix} />
      {/if}
    </form>
  </section>
</ConfigProvider>
