import {Component, OnInit} from '@angular/core';
import { I18nService } from './services/i18n.service';
import { PwaUpdateService } from './services/pwa-update.service';
import { AvatarService } from './services/api/avatar.service';
import { FullscreenService } from './services/fullscreen.service';
import { ViewRoleService } from './services/view-role.service';

@Component({
	selector: 'app-root',
	templateUrl: './app.component.html',
	styleUrls: ['./app.component.scss']
})
export class AppComponent implements OnInit{
	title = 'Ğeconomicus';

	constructor(
		private pwaUpdateService: PwaUpdateService,
		private i18nService: I18nService,
		private avatarService: AvatarService,
		private fullscreenService: FullscreenService,
		private viewRoleService: ViewRoleService
	) {
		this.i18nService.setDefaultLang('fr'); // Default language
		const savedLanguage = localStorage.getItem('language');
		if (savedLanguage) {
			this.i18nService.use(savedLanguage);
		}
	}

	/** Starts PWA update checks, tracks the player or animator view, and keeps players in fullscreen when their session asks for it. */
	public ngOnInit(): void {
		this.pwaUpdateService.init();
		this.viewRoleService.init();
		this.avatarService.session$.subscribe((session) => this.fullscreenService.enforce(!!session?.fullscreen));
	}
}
