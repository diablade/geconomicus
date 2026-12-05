import { Component, Input, OnInit } from '@angular/core';
import { ThemesService } from '../../services/themes.service';

@Component({
	selector: 'app-theme-preview',
	templateUrl: './theme-preview.component.html',
	styleUrls: ['./theme-preview.component.scss'],
})
export class ThemePreviewComponent implements OnInit {
	@Input() theme = '';

	constructor(private themesService: ThemesService) {}

	/** Loads the Twemoji font when this preview draws with it. */
	ngOnInit() {
		if (this.theme === 'THEME.TWEMOJIS') this.themesService.loadTwemojiCss();
	}

	/** The sample emoji or image that stands for this theme. */
	get preview() {
		return this.themesService.themePreviews[this.theme] ?? {};
	}
}
