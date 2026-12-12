<script lang="ts">
  import {
    Alert, ConfigProvider, Drawer, Modal, NotificationHolder, Tag, createNotification, enUS,
    type Locale
  } from '@woodger/antd';

  let { locale }: { locale: Partial<Locale>; } = $props();
  const notification = createNotification();
  notification.open({ title: 'Queued before rendering the holder' });
</script>

<ConfigProvider locale={enUS}>
  <ConfigProvider {locale}>
    <Alert closable title="Report" />
    <Tag closable>Report</Tag>
    <Modal open title="Report" />
    <Drawer open title="Report" />
    <NotificationHolder {notification} />
  </ConfigProvider>
  <Tag closable>Outside</Tag>
</ConfigProvider>
