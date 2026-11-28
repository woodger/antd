<script lang="ts">
  import {
    Cascader, CascaderPanel, type CascaderAutoProps, type CascaderPanelAutoProps
  } from '@woodger/antd';

  type Region = { code: number; label: string; abbreviation: string };
  const options: Region[] = [{ code: 1, label: 'North', abbreviation: 'N' }];
  let selectedRegion = $state<string>();
  let selectedRegions = $state<string[]>([]);

  const single = {
    options,
    fieldNames: { value: 'code' },
    defaultValue: [1],
    onChange(_path, selectedOptions) {
      selectedRegion = selectedOptions?.[0]?.abbreviation;
    }
  } satisfies CascaderAutoProps<Region>;
  const multiple = {
    options,
    fieldNames: { value: 'code' },
    multiple: true,
    defaultValue: [[1]],
    onChange(_paths, selectedOptions) {
      selectedRegions = selectedOptions.flatMap(path => {
        const abbreviation = path[0]?.abbreviation;
        return abbreviation === undefined ? [] : [abbreviation];
      });
    }
  } satisfies CascaderPanelAutoProps<Region>;
</script>

<Cascader {...single} />
<CascaderPanel {...multiple} />
<output>{selectedRegion} {selectedRegions.join(', ')}</output>
