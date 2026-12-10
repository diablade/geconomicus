import { Component, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from "@angular/router";
import { SessionService } from "../services/api/session.service";
import { Subscription } from "rxjs";
import { I18nService } from '../services/i18n.service';
import { externalBrowserUrl, isInAppBrowser } from '../services/inAppBrowser';

@Component({
	selector: 'app-join',
	templateUrl: './join.component.html',
	styleUrls: ['./join.component.scss']
})
export class JoinComponent implements OnInit, OnDestroy {
	sessionId = "";
	name = "";
	fromUnknownAvatar = false;
	joining = false;
	inAppBrowser = isInAppBrowser(
		navigator.userAgent,
		!!(navigator as any).standalone || matchMedia('(display-mode: standalone)').matches
	);
	openInBrowserUrl = externalBrowserUrl(navigator.userAgent, location.href);
	private subscription: Subscription | undefined;

	constructor(private route: ActivatedRoute, private router: Router, private sessionService: SessionService, private i18n: I18nService) {
		this.i18n.loadNamespace('join');
	}

	ngOnInit(): void {
		this.subscription = this.route.params.subscribe(params => {
			this.sessionId = params['sessionId'];
		});
		this.fromUnknownAvatar = this.route.snapshot.queryParamMap.get('newAvatar') === '1';
	}

	//To prevent memory leak
	ngOnDestroy(): void {
		if (this.subscription)
			this.subscription.unsubscribe()
	}

	/** Creates the player's avatar once, then opens its settings; a double tap cannot create two avatars. */
	join() {
		const name = this.name.trim();
		if (!name || this.joining) return;
		this.joining = true;
		this.sessionService.join(this.sessionId, name).subscribe({
			next: (data: any) =>
				this.router.navigate(['avatar', this.sessionId, data.avatarIdx, 'settings'], {
					replaceUrl: true,
					state: { firstJoin: true },
				}),
			error: () => (this.joining = false),
		});
	}
}
