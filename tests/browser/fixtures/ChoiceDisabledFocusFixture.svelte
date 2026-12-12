<script lang="ts">
  import { flushSync } from 'svelte';
  import {
    AutoComplete, Cascader, ConfigProvider, Form, Select, TreeSelect, createForm, enUS, FormItem,
    type AutoCompleteInput
  } from '@woodger/antd';
  import type {
    ChoiceDisabledFocusEvent, ChoiceDisabledFocusProfile
  } from '../popup/choice-disabled-focus-driver';

  let { profile }: { profile: ChoiceDisabledFocusProfile } = $props();
  let disabled = $state(false);
  const theme = { token: { motion: false } };
  const options = [{ value: 'alpha', label: 'Alpha' }];
  const treeData = [{ value: 'alpha', title: 'Alpha' }];
  const form = createForm({ initialValues: { choice: 'alpha', path: ['alpha'] } });
  const events: ChoiceDisabledFocusEvent[] = [];

  window.setChoiceDisabled = next => flushSync(() => { disabled = next; });
  window.takeChoiceDisabledEvents = () => events.splice(0);

  const editorProps = $derived({
    id: 'disable-focus-editor',
    disabled: profile.provider ? undefined : disabled,
    open: profile.controlled ? true : undefined,
    defaultOpen: !profile.controlled,
    showSearch: { onSearch: (value: string) => events.push(['search', value]) },
    onBlur: () => events.push(['blur']),
    onFocus: () => events.push(['focus']),
    onOpenChange: (open: boolean) => events.push(['open', open]),
    onChange: (value: unknown) => events.push(['change', value])
  });
  const width = { width: 240 };
  const editorStyle = { content: { minHeight: '1lh' } };
  const nativeInput = { input: 'input' } as const;

  /** Records a field validation requested by the onBlur trigger. */
  function validateBlur() {
    events.push(['validate']);
    return Promise.resolve();
  }
</script>

{#snippet authoredInput(input: AutoCompleteInput)}
  <input {...input.attributes} use:input.register />
{/snippet}

{#snippet control()}
  {#if profile.family === 'AutoComplete'}
    <AutoComplete {...editorProps} {options} value={form.values.choice} style={width}
      styles={profile.editor ? editorStyle : undefined}
      components={profile.editor === 'component' ? nativeInput : undefined}
      children={profile.editor === 'children' ? authoredInput : undefined} />
  {:else if profile.family === 'Select'}
    {#if profile.tags}
      <Select {...editorProps} mode="tags" {options} />
    {:else}
      <Select {...editorProps} {options} value={form.values.choice} />
    {/if}
  {:else if profile.family === 'TreeSelect'}
    <TreeSelect {...editorProps} {treeData} value={form.values.choice} />
  {:else}
    <Cascader {...editorProps} {options} value={form.values.path} />
  {/if}
{/snippet}

<ConfigProvider {theme} locale={enUS} componentDisabled={profile.provider ? disabled : undefined}>
  {#if profile.form}
    <Form {form}>
      <FormItem name={profile.family === 'Cascader' ? 'path' : 'choice'}
        validateTrigger="onBlur" rules={[{ validator: validateBlur }]}>
        {@render control()}
      </FormItem>
    </Form>
  {:else}
    {@render control()}
  {/if}
  <button id="disable-focus-outside" type="button">Outside</button>
</ConfigProvider>
