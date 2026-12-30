import { Component, NgZone } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { RouterTestingModule } from '@angular/router/testing';
import { ViewRoleService } from './view-role.service';

@Component({ template: '' })
class BlankComponent {}

describe('ViewRoleService', () => {
	/** Navigates to a url inside the Angular zone. */
	const goTo = (url: string) => TestBed.inject(NgZone).run(() => TestBed.inject(Router).navigateByUrl(url));

	beforeEach(() => {
		TestBed.configureTestingModule({
			declarations: [BlankComponent],
			imports: [
				RouterTestingModule.withRoutes([
					{ path: 'player', component: BlankComponent, data: { playerView: true } },
					{ path: 'master', component: BlankComponent },
				]),
			],
		});
		TestBed.inject(ViewRoleService).init();
	});

	afterEach(() => document.body.classList.remove('player-view'));

	it('marks the body on player routes and clears it on animator routes', async () => {
		await goTo('/player');
		expect(document.body.classList).toContain('player-view');
		await goTo('/master');
		expect(document.body.classList).not.toContain('player-view');
	});
});
