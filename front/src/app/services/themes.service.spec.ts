import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { TranslateModule, TranslateService } from '@ngx-translate/core';

import { ThemesService } from './themes.service';

describe('ThemesService', () => {
	let service: ThemesService;
	let http: HttpTestingController;
	let translate: TranslateService;

	/** Answers the pending requests of a theme, if any, with one card name and one icon. */
	const answer = (folder: string, name: string, icon: string, type: string) => {
		http.match((req) => req.url.startsWith(`assets/i18n/themes/${folder}/`)).forEach((req) =>
			req.flush(req.request.url.endsWith('icons.json') ? { type, A01: icon } : { A01: name })
		);
	};

	beforeEach(() => {
		localStorage.setItem('language', 'fr');
		TestBed.configureTestingModule({ imports: [HttpClientTestingModule, TranslateModule.forRoot()] });
		service = TestBed.inject(ThemesService);
		http = TestBed.inject(HttpTestingController);
		translate = TestBed.inject(TranslateService);
	});

	afterEach(() => localStorage.removeItem('language'));

	it('should bring back the names of a theme that was already used', () => {
		service.loadTheme('THEME.EMOJIS');
		answer('emojis', 'Carotte', '🥕', 'EMOJI');
		service.loadTheme('THEME.POKE');
		answer('poke', 'Oeuf Dragon', 'egg.png', 'PNG');
		expect(translate.instant('A01')).toBe('Oeuf Dragon');
		expect(service.hasPNG('A01')).toBeTrue();

		service.loadTheme('THEME.EMOJIS');
		answer('emojis', 'Carotte', '🥕', 'EMOJI');
		expect(translate.instant('A01')).toBe('Carotte');
		expect(service.getIcon('A01')).toBe('🥕');
	});

	it('should ignore the late answer of a theme that was replaced meanwhile', () => {
		service.loadTheme('THEME.POKE');
		service.loadTheme('THEME.EMOJIS');
		answer('emojis', 'Carotte', '🥕', 'EMOJI');
		answer('poke', 'Oeuf Dragon', 'egg.png', 'PNG');

		expect(translate.instant('A01')).toBe('Carotte');
		expect(service.getTypeTheme()).toBe('EMOJI');
	});

	it('should stay on the classic cards when a previous theme answers late', () => {
		service.loadTheme('THEME.POKE');
		service.loadTheme('THEME.CLASSIC');
		answer('poke', 'Oeuf Dragon', 'egg.png', 'PNG');

		expect(service.getTypeTheme()).toBe('CARD');
	});
});
