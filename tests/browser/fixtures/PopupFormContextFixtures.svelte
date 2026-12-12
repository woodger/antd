<script lang="ts">
  import {
    ConfigProvider, Form, Input, Popconfirm, Popover, Tooltip, FormItem, SpaceCompact,
    TooltipUniqueProvider
  } from '@woodger/antd';
  import reference from './ant-design-popup-form-context-reference.json' with { type: 'json' };

  let { profile }: { profile: string; } = $props();
  const theme = { token: { motion: false } };
  const options = {
    open: true, disabled: false, trigger: ['click'] as const, rootClassName: 'probe-surface'
  };
  const rules = [{ required: true }];
  let updated = $state(false);
  let shared = $derived(profile.startsWith('shared-'));
  let outside = $derived(profile === 'shared-outside-form');
  let kind = $derived(outside ? 'tooltip' : profile.replace('shared-', ''));
  let status: 'warning' | 'error' = $derived(updated ? 'warning' : 'error');
  let size: 'large' | 'small' = $derived(updated ? 'large' : 'small');
  let help = $derived(reference.settings.phases[Number(updated)].help);
</script>

{#snippet trigger()}
  <Input id="probe-trigger" data-probe-trigger="" aria-label="Owner field"
    defaultValue="Owner" suffix="unit" />
{/snippet}

{#snippet editor()}
  <Input data-probe-editor="" aria-label="Popup draft" defaultValue="Initial" suffix="unit" />
{/snippet}

{#snippet field()}
  <FormItem name="probe-owner" htmlFor="probe-trigger" label="Owner"
    validateStatus={status} {help} {rules} hasFeedback>
    <SpaceCompact {size}>
      {#if kind === 'tooltip'}
        <Tooltip {...options} unique={shared} title={editor} children={trigger} />
      {:else if kind === 'popover'}
        <Popover {...options} unique={shared} title="Edit" content={editor} children={trigger} />
      {:else}
        <Popconfirm {...options} unique={shared} title="Confirm draft" description={editor}
          children={trigger} />
      {/if}
    </SpaceCompact>
  </FormItem>
{/snippet}

{#snippet form()}
  <Form id="probe-form" size="large" variant="filled">
    {#if shared && !outside}
      <TooltipUniqueProvider>{@render field()}</TooltipUniqueProvider>
    {:else}
      {@render field()}
    {/if}
  </Form>
{/snippet}

<button id="probe-update" type="button" onclick={() => { updated = true; }}>Change owner</button>
<output id="probe-phase">{Number(updated)}</output>
<ConfigProvider {theme}>
  {#if outside}
    <TooltipUniqueProvider>{@render form()}</TooltipUniqueProvider>
  {:else}
    {@render form()}
  {/if}
</ConfigProvider>
