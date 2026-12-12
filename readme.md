# Ant Design for Svelte 5

[![Svelte 5](https://img.shields.io/badge/Svelte-5-FF3E00?logo=svelte&logoColor=white)](https://svelte.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-types-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](https://github.com/woodger/antd/blob/refs/heads/main/LICENSE)

An [Ant Design](https://ant.design/) component library for Svelte and TypeScript with UI components,
form models, themes, and localization.

## Installation

Run this command to use `@woodger/antd` in your project.

```sh
npm install @woodger/antd
```

## Styles

`ConfigProvider` loads the library styles. If you use components without it, import the styles
once in your application entry point or root component. In SvelteKit, you can do this in the
`<script>` block of the root layout at `src/routes/+layout.svelte`.

```ts
import '@woodger/antd/styles.css';
```

## Quick start

```svelte
<script lang="ts">
  import { Button, ConfigProvider, Input, Select } from '@woodger/antd';

  let name = $state('');
  let role = $state<string | undefined>('developer');
</script>

<ConfigProvider theme={{ mode: 'light', primary: 'blue' }}>
  <label for="name">Name</label>
  <Input id="name" bind:value={name} />

  <label for="role">Role</label>
  <Select
    id="role"
    bind:value={role}
    options={[
      { value: 'developer', label: 'Developer' },
      { value: 'designer', label: 'Designer' }
    ]}
    showSearch
    allowClear
  />

  <Button type="primary" onclick={() => console.log(name, role)}>Save</Button>
</ConfigProvider>
```

## Smaller bundles

For the example above, replace the component import with these two imports.

```ts
import { Button, ConfigProvider, Input, Select } from '@woodger/antd/standalone';
import '@woodger/antd/styles/controls.css';
```

The standalone entry exports individual components. Import `InputPassword`
directly when you need it. Use the main entry for compound APIs such as
`Input.Password` and `ConfigProvider.config`.

The standalone provider leaves stylesheet selection to the application.
Use `@woodger/antd/styles/grid.css` for `Row` and `Col`. You can load both
stylesheets together. For the full component set, keep the default imports.

## Documentation

### Using the library

- Components, examples, and limitations. [Component catalog](https://github.com/woodger/antd/tree/refs/heads/main/docs/reference/components)
- Models, fields, validation rules, and submission. [Forms and validation](https://github.com/woodger/antd/blob/refs/heads/main/docs/reference/forms.md)
- Appearance, sizes, and interface language. [Themes and localization](https://github.com/woodger/antd/blob/refs/heads/main/docs/reference/themes.md)
- Theme inheritance, component settings, and `theme.useToken()`. [Theme context](https://github.com/woodger/antd/blob/refs/heads/main/docs/reference/theme-context.md)
- Colors, sizes, and spacing from `theme.getDesignToken()`. [Static design tokens](https://github.com/woodger/antd/blob/refs/heads/main/docs/reference/design-tokens.md)
- Local sizes and provider defaults. [Component sizes](https://github.com/woodger/antd/blob/refs/heads/main/docs/reference/current-size-observation.md)
- Field appearance in `ConfigProvider` and `Form`. [Control variants](https://github.com/woodger/antd/blob/refs/heads/main/docs/reference/control-variants.md)
- Setting `renderEmpty` in ConfigProvider. [Empty states](https://github.com/woodger/antd/blob/refs/heads/main/docs/reference/render-empty.md)
- Popup containers, placement, and list width. [Popup settings](https://github.com/woodger/antd/blob/refs/heads/main/docs/reference/popup-settings.md)
- Configuring the press effect. [Wave effect](https://github.com/woodger/antd/blob/refs/heads/main/docs/reference/wave.md)
- Keyboard interaction and accessibility. [Keyboard and focus](https://github.com/woodger/antd/blob/refs/heads/main/docs/reference/keyboard.md)
- Implemented features and differences from Ant Design. [Porting coverage](https://github.com/woodger/antd/blob/refs/heads/main/docs/reference/ant-design-porting/status.md)

## Developer guide

Install dependencies, build the package, and run checks with the instructions in the
[developer guide](https://github.com/woodger/antd/blob/refs/heads/main/docs/development.md). Shared rules are in the
[development policies](https://woodger.org/development).

## License

The project is distributed under the [MIT license](https://github.com/woodger/antd/blob/refs/heads/main/LICENSE).
