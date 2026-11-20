# Vault Wrapped

Your year in Obsidian, wrapped.

Vault Wrapped looks back at everything you added to your vault this year: how many notes you created, how much you wrote, when you wrote it, and how you connected it all. You tap through it like a story, and at the end you get a card you can share.

![A Vault Wrapped share card](screenshots/card-test-vault.png)

## What you get

- **New notes:** how many you created, what share of your vault that is, and a bar for each month.
- **Words:** words written in new notes, compared to book pages or novels, plus your longest note.
- **Rhythm:** a heatmap of the year, your best streak, your daily notes and your busiest day of the week.
- **Links:** links you made and your most-linked note.
- **Tags:** your top five tags and how many new tags you started using.
- **Firsts and bests:** your first note of the year, your biggest day, the oldest note you came back to, and the canvases, bases and files you added.
- **Your Creativity Flywheel:** a score for each stage (Capture, Curate, Connect, Cultivate, Create) and the archetype they add up to.
- **A share card** (1080×1350) that you can save to your vault or copy to the clipboard.

## The Creativity Flywheel screen

One screen scores your year on the five stages of the [Creativity Flywheel](https://flywheel.practicalpkm.com):

| Stage | What Vault Wrapped counts |
| --- | --- |
| Capture | New notes, and the days you added at least one |
| Curate | New notes you edited again on a later day, and notes with tags or properties |
| Connect | Links you made, and new notes that link to or are linked from another note |
| Cultivate | Older notes you came back to and edited, and new notes you were still adding to a week later |
| Create | Notes of 600 words or more, or notes marked as published (`status: published`, `done` or `shipped`, or a `#published` tag) |

Your weakest stage sets your archetype, using the same six archetypes as the Creativity Flywheel Diagnostic. If every stage scores 70 or more, you're The Prolific Creator. Daily notes count toward Capture, but not toward Curate, Cultivate or Create.

## How it works out when a note was created

Syncing and copying a vault can reset the dates on your files, so Vault Wrapped checks, in this order:

1. A creation date property, such as `created` (Obsidian Web Clipper adds this one for you)
2. The date of a daily note
3. A date at the start of the file name, like `2026-03-14 Meeting` or a Zettelkasten ID
4. The file's own dates, as a last resort

If 50 or more notes share a single file date, it treats them as an import or a sync and leaves them out. It does the same when a plugin or a find-and-replace touches 50 or more older notes on one day, so those don't count as notes you came back to. Your templates folder is always skipped, and so are the share cards Vault Wrapped saves.

## Privacy

Vault Wrapped runs entirely inside your vault and never sends anything anywhere. The share card leaves your note titles off unless you turn them on.

## Install

### With BRAT

1. Install and enable [BRAT](https://obsidian.md/plugins?id=obsidian42-brat) from Community plugins.
2. Open BRAT's settings, choose **Add beta plugin**, and enter `bobbleheadjoe/vault-wrapped`.
3. Turn on **Vault Wrapped** in Settings → Community plugins.

### Manually

1. Download `vault-wrapped-<version>.zip` from the [latest release](https://github.com/bobbleheadjoe/vault-wrapped/releases/latest).
2. Unzip it into your vault's `.obsidian/plugins/` folder, so you end up with `.obsidian/plugins/vault-wrapped/`.
3. Turn on **Vault Wrapped** in Settings → Community plugins. You may need to select the refresh button next to Installed plugins first.

## Use it

Select the gift icon in the ribbon, or run **Vault Wrapped: Open your year in review** from the command palette. Tap the right side of a slide (or press →) to move on, and the left side (or ←) to go back. You can pick a different year on the first slide. In January, it starts with the year that just ended.

## Settings

- **Creation date properties:** the properties that store when a note was created.
- **Excluded folders:** folders to leave out, one per line.
- **Show note titles on the share card:** off by default.

## About

Vault Wrapped is a gift from [Practical PKM](https://practicalpkm.com).

MIT License.
