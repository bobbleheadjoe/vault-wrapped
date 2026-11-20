# Vault Wrapped

Your year in Obsidian, scored on the Creativity Flywheel.

Vault Wrapped looks back at everything you added to your vault this year and shows how well each stage of the Creativity Flywheel is turning: Capture, Curate, Connect, Cultivate and Create. You tap through it like a story, find out your Flywheel archetype, and get a card you can share.

![A Vault Wrapped share card](screenshots/card-test-vault.png)

## What you get

- **A slide for each Flywheel stage**, with the numbers behind it and a strength score out of 100.
- **Your writing rhythm:** a heatmap of the year, your best streak and your busiest day of the week.
- **Your Flywheel archetype:** the same six as the [Creativity Flywheel Diagnostic](https://flywheel.practicalpkm.com), from The Firehose to The Prolific Creator.
- **Your next turn of the wheel:** one concrete thing to work on, based on your weakest stage.
- **A share card** (1080×1350) that you can save to your vault or copy to the clipboard.

## What it measures

| Stage | What Vault Wrapped counts |
| --- | --- |
| Capture | New notes, and the days you added at least one |
| Curate | New notes you edited again on a later day, and notes with tags or properties |
| Connect | Links you made, and new notes that link to or are linked from another note |
| Cultivate | Older notes you came back to and edited, and new notes you were still adding to a week later |
| Create | Notes of 600 words or more, or notes marked as published (`status: published`, `done` or `shipped`, or a `#published` tag) |

Daily notes count toward Capture and your rhythm, but not toward Curate, Cultivate or Create. Your weakest stage is your bottleneck, which sets your archetype. If every stage scores 70 or more, you're The Prolific Creator.

## How it works out when a note was created

Syncing and copying a vault can reset the dates on your files, so Vault Wrapped checks, in this order:

1. A creation date property, such as `created` (Obsidian Web Clipper adds this one for you)
2. The date of a daily note
3. A date at the start of the file name, like `2026-03-14 Meeting` or a Zettelkasten ID
4. The file's own dates, as a last resort

If 50 or more notes share a single file date, it treats them as an import or a sync and leaves them out. It does the same when a plugin or a find-and-replace touches 50 or more older notes on one day, so those don't count as notes you revisited. Your templates folder is always skipped.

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

Vault Wrapped is a gift from [Practical PKM](https://practicalpkm.com). Want the full picture? Take the free, 3-minute [Creativity Flywheel Diagnostic](https://flywheel.practicalpkm.com).

MIT License.
