<script lang="ts">
  import { AutoComplete, type AutoCompleteSemanticInfo } from '@woodger/antd';

  const query = new URLSearchParams(globalThis.location?.search);
  const profile = query.get('profile') ?? 'plain';
  const events = $state<(boolean | string)[][]>([]);

  /** Records public callbacks in the order they run without changing control props. */
  function record(...entry: (boolean | string)[]) {
    events.push(entry);
  }

  const overflow = {
    /** Reports an invocation if this editor ever renders omitted tags. */
    render() {
      record('summary');
      return 'Omitted tags';
    }
  };

  const limits = profile === 'plain' ? {} : {
    maxCount: 0, maxTagCount: profile === 'responsive' ? 'responsive' as const : 0, maxTagTextLength: 1,
    maxTagPlaceholder: profile === 'responsive' ? overflow : 'Omitted tags'
  };

  /** Makes the limits that reach semantic callbacks observable through the root class. */
  function classNames({ props }: AutoCompleteSemanticInfo) {
    const { maxCount, maxTagCount, maxTagTextLength, maxTagPlaceholder } = props;
    const placeholder = maxTagPlaceholder === overflow ? 'renderer' : typeof maxTagPlaceholder;
    return { root: `observed-limits-${maxCount}-${maxTagCount}-${maxTagTextLength}-${placeholder}` };
  }
</script>

<section id="auto-complete-limits-fixture">
  <AutoComplete {...limits} aria-label="Limit query" defaultValue="original query"
    options={[{ value: 'other long choice', label: 'Other choice' }]}
    {classNames} components={profile === 'responsive' ? { input: 'textarea' } : undefined}
    virtual={false} transitionName=""
    onChange={value => record('change', value ?? '')}
    onSelect={value => record('select', value)}
    onOpenChange={expanded => record('open', expanded)}
    showSearch={{ filterOption: false, onSearch: value => record('search', value) }} />
  <output id="auto-complete-limits-events">{JSON.stringify(events)}</output>
</section>
