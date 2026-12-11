<script lang="ts">
  import {
    ConfigProvider, Form, FormItem, Input, createForm,
    type FormConfig, type FormItemTooltip, type FormTooltipProps
  } from '@woodger/antd';
  import { formTooltipIconTheme } from '../form/form-tooltip-icon-driver';

  let { serverCase }: { serverCase?: string; } = $props();
  const form = createForm({ initialValues: { name: 'Initial' } });
  const actions = ['form', 'field', 'fallback', 'empty', 'standard', 'hidden', 'restore'] as const;
  type Mode = 'provider' | typeof actions[number];
  let mode = $state<Mode>('provider');

  const shared = [0, [false, sharedPart], '!'] as const;
  const provider: FormConfig = { tooltip: {
    title: 'Provider details', icon: [0, [false, providerPart], '!'],
    children: [0, [false, childPart], '!'], trigger: 'click',
    getPopupContainer: node => node.ownerDocument.getElementById('form-icon-portal') ?? node.ownerDocument.body
  } };
  const formDefaults: FormTooltipProps = { title: 'Form details', icon: [0, [false, formPart], '!'] };
  const local = {
    provider: {}, form: {}, restore: {},
    field: { title: 'Field details', icon: shared, children: shared },
    fallback: { title: 'Fallback details', icon: null, children: shared },
    empty: { title: 'Empty icon details', icon: [] },
    standard: { title: 'Standard details', icon: 0, children: null },
    hidden: false
  } satisfies Record<Mode, FormItemTooltip>;
  const server = {
    omitted: undefined,
    provider: {},
    form: {},
    field: { icon: [0, [false, fieldPart], '!'] },
    'own-undefined': { icon: undefined },
    null: { icon: null },
    false: { icon: false },
    zero: { icon: 0 },
    'empty-text': { icon: '' },
    'truthy-text': { icon: 'Text' },
    'truthy-number': { icon: 5 },
    true: { icon: true },
    'empty-fragment': { icon: emptyPart },
    'empty-array': { icon: [] },
    default: { icon: null, children: null }
  } satisfies Record<string, FormItemTooltip>;
  const selected = $derived(serverCase !== undefined && Object.hasOwn(server, serverCase)
    ? server[serverCase as keyof typeof server] : local[mode]);
</script>

{#snippet providerPart()}<b data-form-hint="provider" aria-hidden="true">provider</b>{/snippet}
{#snippet formPart()}<b data-form-hint="form" aria-hidden="true">form</b>{/snippet}
{#snippet fieldPart()}<b data-form-hint="field" aria-hidden="true">field</b>{/snippet}
{#snippet childPart()}<b data-form-hint="child" aria-hidden="true">child</b>{/snippet}
{#snippet sharedPart()}<b data-form-hint="shared" aria-hidden="true">shared</b>{/snippet}
{#snippet emptyPart()}{/snippet}

<ConfigProvider theme={formTooltipIconTheme} form={provider}>
  {#each actions as action (action)}
    <button id={`form-icon-${action}`} type="button" onclick={() => { mode = action; }}>{action}</button>
  {/each}
  <button id="form-icon-before" type="button">Before field</button>
  <div id="form-icon-control">
    <Form {form} tooltip={mode === 'form' || serverCase === 'form' ? formDefaults : undefined}>
      <FormItem name="name" label="Name" htmlFor="form-icon-editor" tooltip={selected}>
        <Input id="form-icon-editor" value={form.getFieldValue('name')}
          onValueChange={value => form.setFieldValue('name', value)} />
      </FormItem>
    </Form>
  </div>
  <div id="form-icon-portal"></div>
</ConfigProvider>
