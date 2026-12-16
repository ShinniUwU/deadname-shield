# Store listing

Copy-paste text for the Chrome Web Store, Firefox Add-ons (AMO) and Edge Add-ons.
Screenshots and the promo tile are in `store/screenshots/`.

## Name

Deadname Shield

## Short description

Chrome "Summary" (max 132 chars), AMO "Summary" (max 250), Edge "Short description":

> Replace your deadname with your chosen name on every website. Private and local, made for trans and non-binary people.

## Full description

```
Deadname Shield replaces your deadname with your chosen name on every website you visit, so you don't have to see it. It's made for transgender and non-binary people, and for friends and family who want to get someone's name right.

WHAT IT DOES
• Replaces first, middle and last names, and email addresses, with the names you choose
• Works on almost any site, including names in page titles, dropdowns and account menus
• Can hide the page until names are replaced, so your deadname never flashes on screen
• Optional trans or non-binary pride highlight on replaced names, or no highlight at all
• Stealth mode hides the extension's trans icon and popup so it won't out you
• Allow or block specific sites, with wildcards
• Keyboard shortcut to switch it on and off

PRIVATE BY DESIGN
Everything happens on your device. Deadname Shield collects no data, sends nothing anywhere and keeps no browsing history. Your names stay in your browser's local storage. Syncing across your devices is optional and off by default.

OPEN SOURCE
Deadname Shield is free and open source (MIT), a maintained fork of Deadname Remover by Ari Gibson. It fixes long-standing bugs such as pages staying blank, names being doubled ("JackJack") and tabs freezing when your chosen name contains your deadname.

Source code, bug reports and feature requests: https://github.com/ShinniUwU/deadname-shield
```

## Links

- Homepage / support: https://github.com/ShinniUwU/deadname-shield
- Bug reports: https://github.com/ShinniUwU/deadname-shield/issues
- Privacy policy: https://github.com/ShinniUwU/deadname-shield/blob/main/PRIVACY_POLICY.md

## Category

Suggestions; pick whatever fits best in each store's list.

- Chrome Web Store: Accessibility
- Firefox Add-ons: Social & Communication
- Edge Add-ons: Accessibility

## Search words to use

deadname, chosen name, trans, transgender, non-binary, enby, LGBTQ, name replacer, gender

## Chrome Web Store: Privacy practices tab

**Single purpose**

```
Replaces the user's deadname (a name they no longer use) with their chosen name in the text of web pages they visit.
```

**Permission justification: storage**

```
Stores the user's name pairs and settings (theme, site allow/block lists, keyboard shortcut) locally in the browser. Optional sync storage is only used if the user turns on "Sync settings across devices".
```

**Permission justification: host permissions (content script on all URLs)**

```
The extension has to read and change page text on every site the user visits, because a deadname can appear on any website. All processing happens locally on the page. Users can limit it to specific sites with the allowlist/blocklist in settings.
```

**Remote code:** No, I am not using remote code.

**Data usage:** tick none of the data types. Then tick all three certifications:
- I do not sell or transfer user data to third parties, outside of the approved use cases
- I do not use or transfer user data for purposes that are unrelated to my item's single purpose
- I do not use or transfer user data to determine creditworthiness or for lending purposes

**Trader status:** non-trader (free, not part of a business).

## Firefox Add-ons: submission notes

- Upload: `.output/deadname-shield-<version>-firefox.zip`
- Source code: yes, upload `.output/deadname-shield-<version>-sources.zip` (the build is bundled by Vite, so AMO asks for source)
- License: MIT
- Notes to reviewer:

```
Built with WXT (Vite). To reproduce the build from the source zip:

1. Install Bun 1.x (https://bun.sh)
2. bun install
3. bun run zip:firefox

The output is in .output/. No remote code, no network requests, no data collection
(data_collection_permissions: none). The content script runs on all URLs because it
replaces the user's deadname with their chosen name in page text.
```

## Edge Add-ons

Same zip as Chrome (`.output/deadname-shield-<version>-chrome.zip`) and the same text as above.
