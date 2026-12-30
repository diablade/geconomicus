import { DOCUMENT } from '@angular/common';
import { Inject, Injectable } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class ViewRoleService {
	constructor(
		private router: Router,
		@Inject(DOCUMENT) private document: Document
	) {}

	/** Marks the body as a player view on every route flagged `playerView`, so pages and popups share the same button shape. */
	init(): void {
		this.router.events.pipe(filter((event) => event instanceof NavigationEnd)).subscribe(() => {
			let route = this.router.routerState.snapshot.root;
			while (route.firstChild) route = route.firstChild;
			this.document.body.classList.toggle('player-view', !!route.data['playerView']);
		});
	}
}
