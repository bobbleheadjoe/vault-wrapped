import { Plugin } from "obsidian";
import { WrappedModal } from "./src/modal";
import { DEFAULT_SETTINGS, WrappedSettingTab, WrappedSettings } from "./src/settings";

export default class VaultWrappedPlugin extends Plugin {
	settings: WrappedSettings = { ...DEFAULT_SETTINGS };
	/** The open modal, kept so tests and other commands can reach it. */
	modal: WrappedModal | null = null;

	async onload() {
		await this.loadSettings();

		this.addRibbonIcon("gift", "Open Practical PKM Wrapped", () => this.openWrapped());

		this.addCommand({
			id: "open",
			name: "Open your year in review",
			callback: () => this.openWrapped(),
		});

		this.addSettingTab(new WrappedSettingTab(this.app, this));
	}

	openWrapped(year?: number): WrappedModal {
		this.modal?.close();
		const modal = new WrappedModal(this.app, this, year);
		this.modal = modal;
		modal.onClose = ((orig) => () => {
			orig();
			if (this.modal === modal) this.modal = null;
		})(modal.onClose.bind(modal));
		modal.open();
		return modal;
	}

	async loadSettings() {
		this.settings = { ...DEFAULT_SETTINGS, ...((await this.loadData()) as Partial<WrappedSettings> | null) };
	}

	async saveSettings() {
		await this.saveData(this.settings);
	}
}
