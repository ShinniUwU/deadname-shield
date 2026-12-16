import { defineConfig } from 'wxt'

// See https://wxt.dev/api/config.html
export default defineConfig({
  imports: {
  },
  modules: ['@wxt-dev/unocss', '@wxt-dev/module-svelte'],
  vite: () => ({
    resolve: {
      conditions: ['browser'],
    },
  }),
  manifest: input => ({
    name: 'Deadname Shield',
    browser_specific_settings: {
      // ID is static and can't be changed once published
      gecko: {
        id: 'deadname-shield@shinniuwu.github.io',
        // data_collection_permissions needs Firefox 140+; AMO requires it for new add-ons
        strict_min_version: '140.0',
        data_collection_permissions: { required: ['none'] },
      },
    },
    icons: {
      16: 'icon/trans16.png',
      32: 'icon/trans32.png',
      48: 'icon/trans48.png',
      128: 'icon/trans128.png',
    },
    permissions: ['storage'],
    action: {
      default_icon: 'icon/trans16.png',
      default_popup: 'popup.html',
      default_title: 'Deadname Shield Settings',
    },
    // Chrome only accepts an email object here, so it is left out there
    author: input.browser === 'chrome' ? undefined : 'ShinniUwU',
    homepage_url: 'https://github.com/ShinniUwU/deadname-shield',
    offline_enabled: input.browser === 'chrome' ? true : undefined,
  }),
})
