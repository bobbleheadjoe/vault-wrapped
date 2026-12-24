import { App, PluginSettingTab, Setting } from "obsidian";
import type { SettingDefinitionItem } from "obsidian";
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

const NAMES = {
	created: "Creation date properties",
	excluded: "Excluded folders",
	titles: "Show note titles on the share card",
};

const DESCS = {
	created:
		"Properties that store when a note was created, separated by commas. Practical PKM Wrapped checks these first, then daily note dates, then dates at the start of file names, and finally the file's own dates.",
	excluded: "One folder per line. Notes in these folders aren't counted. Your templates folder is always skipped.",
	titles: "Off by default so your card never shows private note names. You can also switch this on the last slide.",
};

const EXCLUDED_PLACEHOLDER = "Archive\nInbox/Old imports";

export class WrappedSettingTab extends PluginSettingTab {
	constructor(app: App, private plugin: VaultWrappedPlugin) {
		super(app, plugin);
	}

	/**
	 * Obsidian 1.13 and later draw the tab from these, which also puts the settings in settings search.
	 * Older versions never call this and use display() below. The names and descriptions are the same in both.
	 */
	getSettingDefinitions(): SettingDefinitionItem[] {
		return [
			{ name: NAMES.created, desc: DESCS.created, control: { type: "text", key: "createdProperties", placeholder: DEFAULT_SETTINGS.createdProperties, defaultValue: DEFAULT_SETTINGS.createdProperties } },
			{ name: NAMES.excluded, desc: DESCS.excluded, control: { type: "textarea", key: "excludedFolders", placeholder: EXCLUDED_PLACEHOLDER, defaultValue: DEFAULT_SETTINGS.excludedFolders } },
			{ name: NAMES.titles, desc: DESCS.titles, control: { type: "toggle", key: "showTitlesOnCard", defaultValue: DEFAULT_SETTINGS.showTitlesOnCard } },
		];
	}

	getControlValue(key: string): unknown {
		return (this.plugin.settings as unknown as Record<string, unknown>)[key];
	}

	async setControlValue(key: string, value: unknown): Promise<void> {
		(this.plugin.settings as unknown as Record<string, unknown>)[key] = value;
		await this.plugin.saveSettings();
	}

	display(): void {
		const { containerEl } = this;
		containerEl.empty();

		new Setting(containerEl)
			.setName(NAMES.created)
			.setDesc(DESCS.created)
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
			.setName(NAMES.excluded)
			.setDesc(DESCS.excluded)
			.addTextArea((text) =>
				text
					.setPlaceholder(EXCLUDED_PLACEHOLDER)
					.setValue(this.plugin.settings.excludedFolders)
					.onChange(async (value) => {
						this.plugin.settings.excludedFolders = value;
						await this.plugin.saveSettings();
					}),
			);

		new Setting(containerEl)
			.setName(NAMES.titles)
			.setDesc(DESCS.titles)
			.addToggle((toggle) =>
				toggle.setValue(this.plugin.settings.showTitlesOnCard).onChange(async (value) => {
					this.plugin.settings.showTitlesOnCard = value;
					await this.plugin.saveSettings();
				}),
			);
	}
}
