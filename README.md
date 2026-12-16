# Deadname Shield 🏳️‍⚧️

Deadname Shield is a browser extension that replaces deadnames with chosen names (primarily for transgender and non-binary people). By installing it, you can avoid the discomfort of seeing your or a friend/family member's deadname while browsing the web.

Deadname Shield is a maintained fork of [Deadname Remover](https://github.com/arimgibson/Deadname-Remover) by Ari Gibson. All credit for the original extension goes to Ari, WillHayCode and the Deadname Remover contributors. This fork focuses on fixing long-standing bugs and shipping fixes faster.

## What's fixed compared to Deadname Remover

- **Pages no longer go blank.** With "Block Page Until Replacements Finished" on, a page could stay hidden (black or white) until you refreshed it a few times. The page is now always shown again, even if something goes wrong.
- **No more frozen tabs when your chosen name contains your deadname** (for example Marie → Jean-Marie). It used to replace the name over and over.
- **No more doubled names** like "JackJack" or a repeated email address when names overlap.
- **Hyphenated names are left alone.** With Marie → Jean, "Jean-Marie" no longer turns into "Jean-Jean".
- **Page titles that change after load get replaced too**, like Gmail's "Inbox (25) - name@gmail.com" or Outlook tabs.
- **Names inside dropdowns, account menus and web components** (open shadow DOM) are now replaced.
- **No more weird spacing around replaced names** on sites that style the `<mark>` tag.

## Features

- **Replaces deadnames**: Add infinite deadname and chosen name pairs to process and replace on most (if not all) websites
- **Privacy-first**: All data processing locally on device. No data collection or browsing history stored. Settings remain local by default, with optional browser sync. See [Privacy Policy](./PRIVACY_POLICY.md) for more details
- **Performant**: Extremely lightweight, no noticeable difference in page load times. Can run on low-end devices including Chromebooks
- **Pride themes**: Add trans pride and non-binary pride gradient highlights on replaced names
- **Syncing settings across devices**: Keep your settings in sync across all your devices (disabled by default for privacy reasons)
- **Content blocking**: Prevent flashing of deadnames by blocking page content before the extension has finished processing (optional)
- **Stealth mode**: Hide the extension icon to protect privacy and avoid being outed. Recommended to disable text highlighting as well.
- **Site filtering**: Control where the extension operates on a per-site basis (including using wildcards). Can allow or block all sites by default, or specify specific sites to allow or block.

## Installation & Usage

Deadname Shield supports Chromium-based browsers (Chrome, Edge, Brave, Arc, Opera, Helium, etc.) and Firefox. It is not on the Chrome Web Store or Firefox Add-ons yet, so for now you install it from a release.

### Chromium-based browsers

1. Download `deadname-shield-<version>-chrome.zip` from the [latest release](https://github.com/ShinniUwU/deadname-shield/releases/latest) and unzip it
2. Open `chrome://extensions` and turn on "Developer mode" (top right)
3. Click "Load unpacked" and pick the unzipped folder
4. Click the extension icon, then "Open Full Settings" to add name pairs

If you also have Deadname Remover installed, turn it off so both don't run on the same pages. Settings don't carry over, so you'll need to add your names again.

### Firefox

1. Download `deadname-shield-<version>-firefox.zip` from the [latest release](https://github.com/ShinniUwU/deadname-shield/releases/latest)
2. Open `about:debugging#/runtime/this-firefox`
3. Click "Load Temporary Add-on..." and pick the zip

Firefox removes temporary add-ons when it restarts. A permanent install needs the add-on to be signed by Mozilla, which is planned.

### Build it yourself

```bash
git clone https://github.com/ShinniUwU/deadname-shield.git
cd deadname-shield
bun install
bun run build           # Chromium, output in .output/chrome-mv3
bun run build:firefox   # Firefox, output in .output/firefox-mv2
```

## Development & Contributing

See [CONTRIBUTING.md](./CONTRIBUTING.md) for information on how to contribute to the project, including how to develop and build the extension. This README is mostly intended for users of the extension.

## License

Deadname Shield is MIT licensed, same as the original. See [LICENSE](./LICENSE) for more details.

## Privacy Policy

See [PRIVACY_POLICY.md](./PRIVACY_POLICY.md) for more details.

## Contributors

Thanks to everyone who contributed to Deadname Remover, which this fork is built on!

<a href="https://github.com/arimgibson/deadname-remover/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=arimgibson/deadname-remover" />
</a>

## Bugs & Feature Requests

- 🐛 Report bugs or suggest features through [GitHub Issues](https://github.com/ShinniUwU/deadname-shield/issues) (please search for existing issues first)
- 💻 Contribute code or documentation improvements (see [CONTRIBUTING.md](./CONTRIBUTING.md))
- ⭐ Star the repository so other people can find it

## Acknowledgements

- [@arimgibson](https://github.com/arimgibson) for Deadname Remover v2, which this fork is based on
- [@WillHayCode](https://github.com/willhaycode) for the original idea and implementation of Deadname Remover
- [@Gusted](https://github.com/gusted) for a ton of meaningful contributions on top of the original implementation including performance improvements, code cleanup, and more

### Some Shoutouts for Underappreciated Tools Used by Deadname Shield

- [@aklinker1](https://github.com/aklinker1) and WXT's community for the [WXT framework](https://github.com/WXT-Community/WXT) that Deadname Shield is built with
- [@fabian-hiller](https://github.com/fabian-hiller) for [Valibot](https://github.com/fabian-hiller/valibot), a powerful, extensible, and extremely lightweight data validation library
- [@zyyv](https://github.com/zyyv) for [Onu UI](https://github.com/onu-ui/onu-ui), a simple UI library built on top of UnoCSS
- [@AsyncBanana](https://github.com/AsyncBanana) for [microdiff](https://github.com/AsyncBanana/microdiff), a tiny and fast diffing library
- [@noppa](https://github.com/noppa) for [text-security](https://github.com/noppa/text-security), a cross-browser solution for hiding sensitive text
- [@kbrgl](https://github.com/kbrgl) for [svelte-french-toast](https://github.com/kbrgl/svelte-french-toast), a port of the popular [react-hot-toast](https://github.com/timolins/react-hot-toast) library for Svelte

