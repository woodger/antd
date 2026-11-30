<script lang="ts">
  import {
    ConfigProvider, Form, FormErrorList, FormItem, FormList, Input, createForm,
    type FormConfig, type FormProps
  } from '@woodger/antd';
  import FormHostShell from './FormHostShell.svelte';
  import reference from './ant-design-form-style-reference.json' with { type: 'json' };

  let { profile = new URLSearchParams(globalThis.location?.search).get('profile') ?? 'native' }:
    { profile?: string } = $props();
  const { settings } = reference;
  const model = createForm({ initialValues: { account: settings.initial, entries: [] } });
  const theme = { token: { motion: false } };
  const provider: FormConfig = {
    style: settings.provider.style,
    styles: ({ props }) => props.layout === 'vertical' ? settings.provider.styles : undefined
  };
  const mixedProvider: FormConfig = {
    style: 'display:block;display:future-layout;color:rgb(11,22,33) !important;padding-left:9px',
    styles: { content: 'margin-left:3px;margin-left:invalid' }
  };
  let phase = $state(0);
  let authored = $derived(settings.phases[phase]);
  const localStyles: FormProps<typeof model.values>['styles'] = ({ props }) =>
    props.layout === 'vertical' ? authored.styles : undefined;

  /** Restores the visible metadata after the test edits the field. */
  function seedMetadata() {
    model.setFields([{
      name: 'account', errors: settings.errors, warnings: settings.warnings, touched: true
    }]);
  }
</script>

<section id="form-style-fixture">
  {#if profile === 'mixed'}
    <ConfigProvider form={mixedProvider} {theme}>
      <Form component={FormHostShell} style={{ color: 'red', width: 300 }}
        styles={{ root: { paddingLeft: null }, content: { opacity: 0.5 } }}
        data-form-style-root>
        <FormItem label="Custom host" style={{ marginBottom: 0 }}><Input /></FormItem>
      </Form>
    </ConfigProvider>
  {:else}
    <select aria-label="Form style phase" bind:value={phase}>
      {#each settings.phases as step, index (step)}
        <option value={index}>{index}</option>
      {/each}
    </select>
    <button type="button" onclick={seedMetadata}>Seed form style metadata</button>
    <ConfigProvider form={provider} {theme}>
      <ConfigProvider form={authored.replaceProvider ? {} : undefined}>
        <Form name="styled" form={model} layout="vertical"
          component={profile === 'rootless' ? false : 'form'}
          style={authored.style} styles={localStyles} data-form-style-root>
          <section id="form-style-field">
            <FormItem name="account" label="Account" extra={settings.extra} style={authored.itemStyle}>
              <Input aria-label="Edited account" value={model.values.account}
                onValueChange={next => model.setFieldValue('account', next)} />
            </FormItem>
          </section>
          <FormItem>
            <FormList name="entries">
              <FormErrorList class="style-standalone" errors={['Standalone']} />
            </FormList>
          </FormItem>
        </Form>
      </ConfigProvider>
    </ConfigProvider>
    <output aria-label="Form style metadata">{JSON.stringify({
      value: model.getFieldValue('account'), errors: model.getFieldError('account'),
      warnings: model.getFieldWarning('account'), touched: model.isFieldTouched('account')
    })}</output>
  {/if}
</section>
