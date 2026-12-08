# Arkhron - Journal Manager

A journal workspace for Foundry VTT V14, designed for any game system and launched from the Arkhron Hub.

## Installation

Paste the [manifest URL](https://raw.githubusercontent.com/DMArkhron/Arkhron-Journal-Manager/main/module.json) into **Add-on Modules → Install Module**. Enable **Arkhron Hub** (0.8.5 or later) and **Arkhron - Journal Manager** in your world. Use the book icon in the Hub to open the workspace.

- Search world journal and page names, folder names and plain text from native text pages. A search shows up to 80 results.
- Filter the library, bookmarks, recent pages and search by folder and page type (text, image, video, PDF or other).
- The module registers an Arkhron JournalEntry sheet as the default for ordinary world journal opens. Existing custom sheet selections can be changed in Foundry's sheet configuration. When another module supplies a default JournalEntry sheet, select Arkhron there. To use the native default again, disable **Use as the default journal reader** and reload.
- Use the library, bookmarks and recent views to open workspace tabs. Tabs and history are kept per world and user in the current browser or client.
- Select a journal to open its first readable page. The reader displays formatted text, embedded images and videos, native image pages with captions, and native video pages with playback controls. YouTube and Vimeo use embedded players. Use **Open in Foundry** to open the native journal.
- Use **New handout** or **Add page** for NPC, Location and General templates. Templates save as native text pages with an image, description, template-specific details and optional GM notes. Use **Edit** to reopen a template form with its current content, or to open the native page editor for rich text and media pages. A journal with no readable pages offers **Add page** to its owner.
- Click an image to open Foundry's native image popout with its sharing controls. **Show players** opens a recipient picker for the current page and sends through Foundry's journal API. The GM chooses explicitly whether to include players with no existing page access.
- Use the page selector and previous/next controls to navigate. **Reading mode** hides the library.
- The workspace respects Foundry document permissions and excludes secret sections from player previews and search. Compendiums are outside the world search.
- English is the default. Choose Brazilian Portuguese, Spanish, Russian, German, French or Italian in module settings.

## Verify

Run `node --test tests/*.test.mjs` for the permission, search and workspace tests. For a Foundry acceptance test, give a player access to a handout and restrict a second page of the same journal to the GM. Add the same keyword to both pages. As the player, check that the search shows only the handout and that a previously bookmarked page no longer opens when its permission is revoked.

### Individually shared pages

If a player can observe a page but cannot open its parent journal, the active GM synchronizes a separate, single-page entry in the native Journals sidebar. It uses the page name and grants access only to the affected players. Edit and configure permissions on the source page. The mirrored entry follows source updates and revocations, and excludes hidden blocks and GM notes. In **Show to players**, pages with an image always open the Foundry image viewer and the persistent-access option grants access to the selected page.
