import { Injectable } from '@angular/core';
import { I18nService } from './i18n.service';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject } from 'rxjs';

@Injectable({
	providedIn: 'root',
})
export class ThemesService {
	icons: Record<string, string> = {};
	currentTheme = '';
	private requestedTheme = '';
	private namesNamespace = '';
	themes: Record<string, string> = {
		'THEME.TWEMOJIS': 'twemojis',
		'THEME.EMOJIS': 'emojis',
		'THEME.CLASSIC': 'classic',
        'THEME.POKE':'poke'
	};
	themePreviews: Record<string, { icon?: string; png?: string }> = {
		'THEME.TWEMOJIS': { icon: '🥕' },
		'THEME.EMOJIS': { icon: '🥕' },
		'THEME.CLASSIC': { png: 'assets/images/lvl1.png' },
		'THEME.POKE': { png: 'assets/i18n/themes/poke/images/minidraco.png' },
	};

	private _typeTheme$ = new BehaviorSubject<string>('CARD');
	readonly typeTheme$ = this._typeTheme$.asObservable();

	setTypeTheme(typeTheme: string) {
		this._typeTheme$.next(typeTheme);
	}

	constructor(
		private i18nService: I18nService,
		private http: HttpClient
	) {}

	/** Applies a theme's card names and icons; when several are asked for in a row, the last one wins. */
	async loadTheme(themeKey: string): Promise<void> {
		this.requestedTheme = themeKey;
		//load language translations for the theme
		if (themeKey === 'THEME.CLASSIC') {
			this.setTypeTheme('CARD');
		} else {
			const namespace = this.themes[themeKey];
			const pathIcon = this.getThemeFolder(themeKey);
			//load icons for the theme
			if (namespace === 'twemojis') {
				//use emojis from twemojis  (twemoji is loaded via css)
				this.loadTwemojiCss();
			} else {
				this.unloadTwemojiCss();
			}
			this.i18nService.replaceNamespace(this.namesNamespace, 'themes/' + pathIcon, 'fr');
			this.namesNamespace = 'themes/' + pathIcon;
			const path = `assets/i18n/themes/${pathIcon}/icons.json`;
			this.http.get<Record<string, string>>(path).subscribe((icons: Record<string, string>) => {
				if (this.requestedTheme !== themeKey) return;
				this.icons = namespace === 'twemojis' ? this.stripVariationSelectors(icons) : icons;
				this.currentTheme = namespace;
				if (namespace === 'twemojis') {
					this.setTypeTheme('TWEMOJI');
				} else {
					this.setTypeTheme(icons['type'] as 'CARD' | 'EMOJI' | 'TWEMOJI' | 'SVG' | 'PNG');
				}
			});
		}
	}

	loadTwemojiCss() {
		if (document.getElementById('twemoji-css')) return;
		const link = document.createElement('link');
		link.id = 'twemoji-css';
		link.rel = 'stylesheet';
		link.href = 'https://cdn.jsdelivr.net/npm/twemoji-colr-font@15.0.3/twemoji.css';
		document.head.appendChild(link);
	}

	unloadTwemojiCss() {
		const link = document.getElementById('twemoji-css');
		if (link) link.remove();
	}

	/** Drops the emoji variation selectors the Twemoji font renders as stray glyphs. */
	stripVariationSelectors(icons: Record<string, string>): Record<string, string> {
		return Object.fromEntries(
			Object.entries(icons).map(([key, value]) => [key, value.replace(/\uFE0F/g, '')])
		);
	}

	getIcon(key: string): string {
		return this.icons[key];
	}

	getPNG(key: string): string {
		return `assets/i18n/themes/${this.currentTheme}/images/${this.icons[key]}`;
	}

	hasPNG(key: string): boolean {
		return this.getTypeTheme() === 'PNG' && !!this.icons[key]?.endsWith('.png');
	}

	getTypeTheme(): string {
		return this._typeTheme$.value!;
	}

	/** Folder under assets/i18n/themes holding a theme's names and icons; twemojis shares the emojis one. */
	getThemeFolder(themeKey: string): string {
		const namespace = this.themes[themeKey];
		return namespace === 'twemojis' ? 'emojis' : namespace;
	}

	getThemeName(theme: string): string {
		return this.themes[theme];
	}

	getCurrentTheme(): string {
		return this.currentTheme;
	}

	getThemes(): Record<string, string> {
		return this.themes;
	}

	getThemesKeys(): string[] {
		return Object.keys(this.themes);
	}
}
