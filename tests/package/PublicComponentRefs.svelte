<script lang="ts">
  import { Affix, Breadcrumb, FloatButton, Input, Menu, Select } from '@woodger/antd';
  import type {
    AffixRef, BreadcrumbRef, FloatButtonRef, InputRef, MenuRef, RefSelectProps
  } from '@woodger/antd';

  let affix = $state<AffixRef>();
  let breadcrumb = $state<BreadcrumbRef>();
  let action = $state<FloatButtonRef>();
  let input = $state<InputRef>();
  let menu = $state<MenuRef>();
  let select = $state<RefSelectProps>();
  let list = $state<HTMLUListElement>();
</script>

<Breadcrumb items={[{ title: 'Settings' }]} bind:nativeElement={breadcrumb} />
<Affix offsetTop={0} bind:this={affix}>
  <Input aria-label="Search settings" bind:this={input} />
  <FloatButton content="Search" bind:nativeElement={action} onclick={() => input?.focus()} />
</Affix>
<Menu items={[{ key: 'settings', label: 'Settings' }]} bind:this={menu} bind:nativeElement={list} />
<Select
  mode="multiple"
  options={[{ value: 1, label: 'General' }]}
  bind:this={select}
  aria-label="Sections"
/>
<button type="button" onclick={() => affix?.updatePosition.cancel()}>Cancel repositioning</button>
<button type="button" onclick={() => select?.scrollTo(0)}>Scroll to first section</button>
<output>{menu?.findItem({ key: 'settings' })?.closest('ul') === list ? 'Ready' : 'Waiting'}</output>
