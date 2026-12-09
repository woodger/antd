<script lang="ts">
  import { ConfigProvider, Table } from '@woodger/antd';
  import { scrollThemeColumns, scrollThemeDimensions, scrollThemeRows, tableScrollThemeStates }
    from '../table/table-scroll-theme-driver';

  let changed = $state(false);
  const props = $derived(tableScrollThemeStates[changed ? 1 : 0]);
  const columns = [...scrollThemeColumns];
</script>

<section id="table-scroll-theme-fixture">
  <button id="scroll-theme-change" onclick={() => { changed = true; }}>Change scrollbar theme</button>
  <ConfigProvider {...props}>
    <div id="scroll-theme-virtual" style="width:380px">
      <Table virtual size="small" columns={columns} dataSource={scrollThemeRows}
        scroll={scrollThemeDimensions} pagination={false} aria-label="Virtual scroll theme" />
    </div>
    <div id="scroll-theme-ordinary" style="width:380px">
      <Table size="small" columns={columns} dataSource={scrollThemeRows}
        scroll={scrollThemeDimensions} pagination={false} aria-label="Ordinary scroll theme" />
    </div>
  </ConfigProvider>
</section>
