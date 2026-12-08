<script lang="ts">
  import { Cascader, ConfigProvider, enUS } from '@woodger/antd';
  import reference from '../../reference/ant-design-cascader-suffix-icons-reference.json';

  let { profileId = new URLSearchParams(globalThis.location?.search).get('profile') }: {
    profileId?: string | null;
  } = $props();
  const profile = $derived(reference.cases.find(entry => entry.profile.id === profileId)
    ?.profile ?? reference.cases[0].profile);
  const { id: _id, provider, searchIcon, ...fieldOptions } = $derived(profile);
  let suppressed = $state(false);
  const context = $derived({
    suffixIcon: 'Inherited arrow',
    searchIcon: 'Inherited search',
    loadingIcon: 'Inherited loading',
    ...provider
  });
  const options = [{ value: 'alpha', label: 'Alpha' }, { value: 'beta', label: 'Beta' }];
  const theme = { token: { motion: false } };
</script>

<section id="cascader-suffix-icons-fixture">
  <ConfigProvider {theme} locale={enUS} cascader={context}>
    <Cascader {...fieldOptions} {options} class="suffix-probe"
      showSearch={{ searchIcon: suppressed ? null : searchIcon }} />
  </ConfigProvider>
  <button type="button" onclick={() => { suppressed = true; }}>Suppress search icon</button>
  <button type="button" onclick={() => { suppressed = false; }}>Restore search icon</button>
</section>
