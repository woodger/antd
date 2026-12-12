<script lang="ts">
  import {
    Button, Checkbox, Col, ConfigProvider, Input, Row, Select, InputPassword
  } from '@woodger/antd';

  let { prefix = 'ant' }: { prefix?: string } = $props();
  let name = $state('Ada');
</script>

<ConfigProvider prefixCls={prefix} direction="rtl" theme={{ token: { screenMDMin: 816, screenMD: 816 } }}>
  <Row>
    <Col span={24} md={12}>
      <Input bind:value={name} />
      <InputPassword placeholder="Password" />
      <Checkbox defaultChecked>Keep selection</Checkbox>
      <Select value="one" options={[{ value: 'one', label: 'First' }]} />
      <Button type="primary">Save</Button>
    </Col>
  </Row>
</ConfigProvider>
