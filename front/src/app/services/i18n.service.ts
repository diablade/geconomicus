import {Injectable} from '@angular/core';
import {TranslateService} from '@ngx-translate/core';
import {Observable, ReplaySubject, take, tap} from 'rxjs';
import {environment} from '../../environments/environment';
import {HttpClient} from '@angular/common/http';

/**
 * Service for handling internationalization (i18n) and translations
 * Provides caching, type safety, and development-time warnings for missing translations
 */
@Injectable({
	providedIn: 'root'
})
export class I18nService {
	private readonly STORAGE_KEY = 'language';
	private readonly DEFAULT_LANG = 'fr';
	private readonly SUPPORTED_LANGS = ['fr', 'en', 'it', 'de', 'es', 'ja', 'ro', 'sr', 'pt', 'eo'];
	private translationCache = new Map<string, string>();
	private missingTranslations = new Set<string>();
	private loadedNamespaces = new Set<string>();
	private fetchedNamespaces = new Set<string>();
	private namespaceFallbacks = new Map<string, string>();
	private langReady$ = new ReplaySubject<string>(1);

	constructor(private translate: TranslateService, private http: HttpClient) {
		this.translate.onLangChange.subscribe(({lang}) => {
			this.translationCache.clear();
			this.langReady$.next(lang);
			this.loadedNamespaces.forEach(namespace => this.fetchNamespace(namespace, lang));
		});
		this.initializeLanguage();
	}

	loadNamespace(namespace: string, fallbackLang?: string): void {
		this.loadedNamespaces.add(namespace);
		if (fallbackLang) {
			this.namespaceFallbacks.set(namespace, fallbackLang);
		}
		this.langReady$.pipe(take(1)).subscribe(lang => this.fetchNamespace(namespace, lang));
	}

	/** Loads a namespace in place of another one that defines the same keys, so the new wording wins even if it was loaded before. */
	replaceNamespace(previous: string, next: string, fallbackLang?: string): void {
		if (previous && previous !== next) {
			this.loadedNamespaces.delete(previous);
			this.fetchedNamespaces.forEach((fetchKey) => {
				if (fetchKey.startsWith(`${previous}|`)) this.fetchedNamespaces.delete(fetchKey);
			});
		}
		this.loadNamespace(next, fallbackLang);
	}

	/** Merges a fetched namespace into the translations, unless it was replaced while the request was running. */
	private applyNamespace(namespace: string, lang: string, extra: any): void {
		if (!this.loadedNamespaces.has(namespace)) return;
		this.translate.setTranslation(lang, extra, true);
		this.translationCache.clear();
	}

	private fetchNamespace(namespace: string, lang: string): void {
		const fetchKey = `${namespace}|${lang}`;
		if (this.fetchedNamespaces.has(fetchKey)) {
			return;
		}
		this.fetchedNamespaces.add(fetchKey);

		const path = `assets/i18n/${namespace}/${lang}.json`;

		this.http.get(path).subscribe({
			next: (extra: any) => this.applyNamespace(namespace, lang, extra),
			error: () => {
				this.fetchedNamespaces.delete(fetchKey);
				const fallbackLang = this.namespaceFallbacks.get(namespace);
				if (fallbackLang && fallbackLang !== lang) {
					this.fetchNamespaceFallback(namespace, lang, fallbackLang);
					return;
				}
				console.error(`Failed to load i18n namespace: ${path}`);
			}
		});
	}

	private fetchNamespaceFallback(namespace: string, lang: string, fallbackLang: string): void {
		const fetchKey = `${namespace}|${lang}`;
		this.fetchedNamespaces.add(fetchKey);

		this.http.get(`assets/i18n/${namespace}/${fallbackLang}.json`).subscribe({
			next: (extra: any) => this.applyNamespace(namespace, lang, extra),
			error: () => {
				this.fetchedNamespaces.delete(fetchKey);
				console.error(`Failed to load i18n namespace fallback: assets/i18n/${namespace}/${fallbackLang}.json`);
			}
		});
	}

	/**
	 * Initialize the language based on stored preference or browser language
	 */
	private initializeLanguage(): void {
		const savedLang = localStorage.getItem(this.STORAGE_KEY);
		const browserLang = this.translate.getBrowserLang();
		const initialLang = savedLang ||
			(browserLang && this.SUPPORTED_LANGS.includes(browserLang) ? browserLang : this.DEFAULT_LANG);

		this.use(initialLang);
	}

	/**
	 * Get instant translation with caching
	 * @param key Translation key
	 * @param params Optional parameters for interpolation
	 * @returns Translated string
	 */
	instant(key: string, params?: any): string {
		// Check cache first
		const cacheKey = `${key}-${JSON.stringify(params)}`;
		if (this.translationCache.has(cacheKey)) {
			return this.translationCache.get(cacheKey)!;
		}

		const translation = this.translate.instant(key, params);

		if (translation === key) {
			if (!environment.production) {
				this.missingTranslations.add(key);
				console.warn(`Missing translation for key: ${key}`);
			}
			return translation;
		}

		// Cache the result
		this.translationCache.set(cacheKey, translation);

		return translation;
	}

	/**
	 * Get translation as observable with caching
	 * @param key Translation key
	 * @param params Optional parameters for interpolation
	 * @returns Observable of translated string
	 */
	get(key: string, params?: any): Observable<string> {
		return this.translate.get(key, params).pipe(
			tap(translation => {
				if (translation === key && !environment.production) {
					this.missingTranslations.add(key);
					console.warn(`Missing translation for key: ${key}`);
				}
			})
		);
	}

	getAll(keys: string[]): Observable<string[]> {
		return this.translate.get(keys);
	}

	onLangChange() {
		return this.translate.onLangChange;
	}

	/** Emits whenever translations are added, such as when a feature namespace finishes loading. */
	onTranslationChange() {
		return this.translate.onTranslationChange;
	}

	/**
	 * Set current language
	 * @param lang Language code
	 * @throws Error if language is not supported
	 */
	use(lang: string): void {
		if (!this.SUPPORTED_LANGS.includes(lang)) {
			console.error(`Unsupported language: ${lang}`);
			lang = 'fr';
		}

		localStorage.setItem(this.STORAGE_KEY, lang);

		if (lang === this.translate.currentLang) {
			return;
		}

		this.langReady$ = new ReplaySubject<string>(1);
		this.translationCache.clear(); // Clear cache when language changes
		this.translate.use(lang);
	}

	/**
	 * Get current language
	 * @returns Current language code
	 */
	getCurrentLang(): string {
		return this.translate.currentLang;
	}

	/**
	 * Get list of supported languages
	 * @returns Array of supported language codes
	 */
	getSupportedLanguages(): string[] {
		return [...this.SUPPORTED_LANGS];
	}

	/**
	 * Get list of missing translations (development only)
	 * @returns Array of missing translation keys
	 */
	getMissingTranslations(): string[] {
		return Array.from(this.missingTranslations);
	}

	/**
	 * Clear translation cache
	 */
	clearCache(): void {
		this.translationCache.clear();
	}

	/**
	 * Set default language
	 * @param lang Language code
	 */
	setDefaultLang(lang: string): void {
		if (!this.SUPPORTED_LANGS.includes(lang)) {
			throw new Error(`Unsupported language: ${lang}`);
		}
		this.translate.setDefaultLang(lang);
	}

	/**
	 * Check if a translation key exists
	 * @param key Translation key to check
	 * @returns boolean indicating if the key exists
	 */
	hasKey(key: string): boolean {
		return this.translate.instant(key) !== key;
	}

	/**
	 * Get all available languages
	 * @returns Array of available language codes
	 */
	getLangs(): string[] {
		return this.translate.getLangs();
	}
}
