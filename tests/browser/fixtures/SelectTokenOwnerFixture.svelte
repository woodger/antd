<script lang="ts">
  import { flushSync } from 'svelte';
  import { Select } from '@woodger/antd';
  import { selectTokenOwnerProfiles } from '../select/select-token-owner-driver';

  const id = new URLSearchParams(location.search).get('profile');
  const profile = selectTokenOwnerProfiles.find(sample => sample.id === id);
  if (!profile) throw new Error(`Unknown Select token owner profile ${id}`);
  const clear = 'clear' in profile ? profile.clear : undefined;

  interface Option { value: string; label: string; revision: number; }
  const Field = Select<string, 'tags' | 'multiple', Option>;
  let value = $state<string[]>(['a']);
  let revision = $state(0);
  let events = $state<unknown[][]>([]);
  const options = $derived([
    { value: 'a', label: 'Alpha', revision },
    { value: revision ? 'replacement-b' : 'b', label: 'Beta', revision },
    { value: revision ? 'replacement-c' : 'c', label: 'Gamma', revision }
  ]);
  const handlers = $derived(createHandlers(revision, profile));

  /** Makes the option and listener revision visible in every callback. */
  function createHandlers(
    ownerRevision: number,
    { split, reaction }: (typeof selectTokenOwnerProfiles)[number]
  ) {
    return {
      tokenSeparators(text: string) {
        events.push(['tokenize', ownerRevision, text]);
        if (clear === 'restore' && text === '') return ['Beta'];
        if (!ownerRevision && reaction !== 'keep' && ['query', 'Beta,Gamma'].includes(text)) {
          flushSync(() => { revision = 1; });
        }
        return split ? text.split(',') : [text];
      },
      onClear() {
        events.push(['clear', ownerRevision]);
        if (!ownerRevision && reaction !== 'keep') flushSync(() => { revision = 1; });
      },
      onChange(next: string[], options: Partial<Option>[]) {
        events.push(['change', ownerRevision, next, options.map(option => option.revision ?? null)]);
        value = next;
      },
      onSelect(next: string, option: Partial<Option>) {
        events.push(['select', ownerRevision, next, option.revision ?? null]);
      },
      onSearch(text: string) { events.push(['search', ownerRevision, text]); },
      onOpenChange(open: boolean) { events.push(['open', ownerRevision, open]); },
      onBlur() { events.push(['blur', ownerRevision]); }
    };
  }
</script>

<section id="select-token-owner-fixture" data-revision={revision}>
  {#if !revision || profile.reaction !== 'remove'}
    <Field aria-label="Token owner" mode={profile.mode} {options} {value}
      style={{ width: 300 }} transitionName="" virtual={false}
      components={'intrinsic' in profile ? { input: 'input' } : undefined}
      allowClear={clear ? { label: 'Clear token owner' } : undefined}
      maxCount={clear === 'limit' ? 1 : undefined}
      tokenSeparators={handlers.tokenSeparators} onChange={handlers.onChange}
      onClear={handlers.onClear}
      onSelect={handlers.onSelect} onBlur={handlers.onBlur} onOpenChange={handlers.onOpenChange}
      showSearch={{ onSearch: handlers.onSearch, filterOption: false }} />
  {/if}
</section>
<output id="select-token-owner-events">{JSON.stringify(events)}</output>
