# Practical PKM Wrapped

Your year in Obsidian, wrapped.

*Previously called Vault Wrapped. It's the same plugin, and the BRAT address and the plugin folder haven't changed.*

Practical PKM Wrapped looks back at everything you added to your vault this year: how many notes you created, how much you wrote, when you wrote it, and how you connected it all. You tap through it like a story, and at the end you get a card you can share.

![A Practical PKM Wrapped share card](screenshots/card-test-vault.png)

## What you get

- **New notes:** how many you created, what share of your vault that is, and a bar for each month.
- **Words:** words written in new notes, the well-known book that's shorter than what you wrote ("longer than The Hobbit"), how long it would take to read it all back, and your longest note.
- **Rhythm:** a heatmap of the year, your best streak, your daily notes and your busiest day of the week.
- **Links:** links you made and your most-linked note.
- **Tags:** your top five tags and how many new tags you started using.
- **Word of the year:** the word that showed up in the most titles of your new notes, with the three closest behind it. Daily notes, dates and filler words like "the" and "note" don't count, and a word needs at least three titles.
- **Firsts and bests:** your first note of the year, a milestone if you passed one ("Your 1,000th note", with the note that got you there), your biggest day, the oldest note you came back to, and the canvases, bases and files you added.
- **Your vault by the numbers,** all time: notes, folders, links, tags, files, community plugins, canvases and bases. It also shows how far back your vault goes, how many links point to notes you haven't written yet, your theme and snippets, and how much space it all takes.
- **Your note-taking personality,** based on what you did most this year.
- **A share card** (1080×1350) with your year and your all-time vault totals on one image. You can save it to your vault or copy it to the clipboard.

## Note-taking personalities

You get the personality that matches what you did most:

| Personality | What earns it |
| --- | --- |
| The Chronicler | Daily notes make up a big part of your year |
| The Weaver | Lots of links between your notes |
| The Wordsmith | Long notes, 400 words or more on average |
| The Gatherer | Lots of images and files saved alongside your notes |
| The Curator | Most of your notes are tagged or have properties |
| The Gardener | A long streak of days with new notes |
| The Explorer | You're just getting started (fewer than 10 new notes) |

## How it works out when a note was created

Syncing and copying a vault can reset the dates on your files, so Practical PKM Wrapped checks, in this order:

1. A creation date property, such as `created` (Obsidian Web Clipper adds this one for you)
2. The date of a daily note
3. A date at the start of the file name, like `2026-03-14 Meeting` or a Zettelkasten ID
4. The file's own dates, as a last resort

If 50 or more notes share a single file date, it treats them as an import or a sync and leaves them out. It does the same when a plugin or a find-and-replace touches 50 or more older notes on one day, so those don't count as notes you came back to. Your templates folder is always skipped, and so are the share cards Practical PKM Wrapped saves.

## Privacy

Practical PKM Wrapped runs entirely inside your vault and never sends anything anywhere. The share card leaves your note titles off unless you turn them on.

## Install

### With BRAT

1. Install and enable [BRAT](https://obsidian.md/plugins?id=obsidian42-brat) from Community plugins.
2. Open BRAT's settings, choose **Add beta plugin**, and enter `bobbleheadjoe/vault-wrapped`.
3. Turn on **Practical PKM Wrapped** in Settings → Community plugins.

### Manually

1. Download `vault-wrapped-<version>.zip` from the [latest release](https://github.com/bobbleheadjoe/vault-wrapped/releases/latest).
2. Unzip it into your vault's `.obsidian/plugins/` folder, so you end up with `.obsidian/plugins/practical-pkm-wrapped/`.
3. Turn on **Practical PKM Wrapped** in Settings → Community plugins. You may need to select the refresh button next to Installed plugins first.

## Use it

Select the gift icon in the ribbon, or run **Practical PKM Wrapped: Open your year in review** from the command palette. Tap the right side of a slide (or press →) to move on, and the left side (or ←) to go back. You can pick a different year on the first slide. In January, it starts with the year that just ended.

## Settings

- **Creation date properties:** the properties that store when a note was created.
- **Excluded folders:** folders to leave out, one per line.
- **Show note titles on the share card:** off by default.

## About

A gift from [Practical PKM](https://practicalpkm.com).

MIT License.
