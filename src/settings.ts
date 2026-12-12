import { App, PluginSettingTab, Setting } from "obsidian";
import type VaultWrappedPlugin from "../main";

export interface WrappedSettings {
	/** Comma-separated frontmatter properties that hold a note's creation date. */
	createdProperties: string;
	/** One folder per line. Notes inside are ignored. */
	excludedFolders: string;
	/** Show note titles (most-linked note) on the share card. */
	showTitlesOnCard: boolean;
}

export const DEFAULT_SETTINGS: WrappedSettings = {
	createdProperties: "created, date created, created_at, creation date, createdAt, created date",
	excludedFolders: "",
	showTitlesOnCard: false,
};

export function parseList(value: string, sep: RegExp): string[] {
	return value
		.split(sep)
		.map((s) => s.trim())
		.filter((s) => s.length > 0);
}

export class WrappedSettingTab extends PluginSettingTab {
	constructor(app: App, private plugin: VaultWrappedPlugin) {
		super(app, plugin);
	}

	display(): void {
		const { containerEl } = this;
		containerEl.empty();

		new Setting(containerEl)
			.setName("Creation date properties")
			.setDesc(
				"Properties that store when a note was created, separated by commas. Practical PKM Wrapped checks these first, then daily note dates, then dates at the start of file names, and finally the file's own dates.",
			)
			.addText((text) =>
				text
					.setPlaceholder(DEFAULT_SETTINGS.createdProperties)
					.setValue(this.plugin.settings.createdProperties)
					.onChange(async (value) => {
						this.plugin.settings.createdProperties = value;
						await this.plugin.saveSettings();
					}),
			);

		new Setting(containerEl)
			.setName("Excluded folders")
			.setDesc("One folder per line. Notes in these folders aren't counted. Your templates folder is always skipped.")
			.addTextArea((text) =>
				text
					.setPlaceholder("Archive\nInbox/Old imports")
					.setValue(this.plugin.settings.excludedFolders)
					.onChange(async (value) => {
						this.plugin.settings.excludedFolders = value;
						await this.plugin.saveSettings();
					}),
			);

		new Setting(containerEl)
			.setName("Show note titles on the share card")
			.setDesc("Off by default so your card never shows private note names. You can also switch this on the last slide.")
			.addToggle((toggle) =>
				toggle.setValue(this.plugin.settings.showTitlesOnCard).onChange(async (value) => {
					this.plugin.settings.showTitlesOnCard = value;
					await this.plugin.saveSettings();
				}),
			);
	}
}
