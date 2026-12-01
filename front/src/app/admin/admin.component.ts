import { Component, OnInit } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatSlideToggle } from '@angular/material/slide-toggle';
import { faArrowLeft } from '@fortawesome/free-solid-svg-icons';
import * as _ from 'lodash-es';
import { ADMIN_COLLECTIONS, AdminCollection, AdminCounts, AdminService } from '../services/api/admin.service';
import { SessionService } from '../services/api/session.service';
import { I18nService } from '../services/i18n.service';
import { SnackbarService } from '../services/snackbar.service';
import { ConfirmDialogComponent } from '../dialogs/confirm-dialog/confirm-dialog.component';
import { Session } from '../models/session';

@Component({
	selector: 'app-admin',
	templateUrl: './admin.component.html',
	styleUrls: ['./admin.component.scss'],
})
export class AdminComponent implements OnInit {
	protected readonly faArrowLeft = faArrowLeft;
	protected readonly collections = ADMIN_COLLECTIONS;
	password = '';
	sessions: Session[] = [];
	exportSessionId = '';
	deleteSessionId = '';
	selected: Record<AdminCollection, boolean> = { sessions: true, gameStates: true, events: true, surveys: true };

	constructor(
		protected adminService: AdminService,
		private sessionService: SessionService,
		private i18nService: I18nService,
		private snackbarService: SnackbarService,
		private dialog: MatDialog
	) {}

	/** Loads the admin translations, and the sessions when a token from earlier in this tab is still held. */
	ngOnInit() {
		this.i18nService.loadNamespace('admin');
		if (this.adminService.logged) this.loadSessions();
	}

	/** Collections ticked for export. */
	get chosenCollections(): AdminCollection[] {
		return this.collections.filter((name) => this.selected[name]);
	}

	/** Trades the password for an admin token, then loads the session list. */
	login() {
		this.adminService.login(this.password).subscribe(() => {
			this.password = '';
			this.loadSessions();
		});
	}

	/** Fetches every session, newest first. */
	loadSessions() {
		this.sessionService.getAll().subscribe((data) => (this.sessions = _.orderBy(data, 'createdAt', 'desc')));
	}

	/** Downloads the chosen collections as a JSON file named after the session and the date. */
	export() {
		this.adminService.export(this.chosenCollections, this.exportSessionId).subscribe((text) => {
			const session = this.sessions.find((s) => s._id === this.exportSessionId);
			const scope = session ? _.kebabCase(session.name) || session._id : 'all';
			const link = document.createElement('a');
			link.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
			link.download = `geco-${scope}-${new Date().toISOString().slice(0, 10)}.json`;
			link.click();
			URL.revokeObjectURL(link.href);
		});
	}

	/** Reads the picked export file and sends it to the back after confirmation. */
	async import(input: HTMLInputElement) {
		const file = input.files?.[0];
		input.value = '';
		if (!file) return;
		const text = await file.text();
		this.confirm('ADMIN.IMPORT_CONFIRM', () =>
			this.adminService.import(text).subscribe((counts) => {
				this.snackbarService.showSuccess(this.i18nService.instant('ADMIN.IMPORT_DONE', { counts: this.format(counts) }));
				this.loadSessions();
			})
		);
	}

	/** Deletes orphan games, events and surveys after confirmation. */
	clean() {
		this.confirm('ADMIN.CLEAN_CONFIRM', () =>
			this.adminService.clean().subscribe((counts) =>
				this.snackbarService.showSuccess(this.i18nService.instant('ADMIN.CLEAN_DONE', { counts: this.format(counts) }))
			)
		);
	}

	/** Deletes the chosen session with its games, events and surveys after confirmation. */
	deleteSession() {
		const session = this.sessions.find((s) => s._id === this.deleteSessionId);
		if (!session) return;
		this.confirm('ADMIN.DELETE_SESSION_CONFIRM', () =>
			this.adminService.deleteSession(session._id).subscribe(() => {
				this.snackbarService.showSuccess(this.i18nService.instant('ADMIN.DELETE_SESSION_DONE', { name: session.name }));
				this.sessions = this.sessions.filter((s) => s._id !== session._id);
				this.deleteSessionId = '';
				if (this.exportSessionId === session._id) this.exportSessionId = '';
			})
		);
	}

	/** Saves a session's dev mode, putting the toggle back if the back refuses. */
	setDevMode(session: Session, toggle: MatSlideToggle) {
		this.adminService.setDevMode(session._id, toggle.checked).subscribe({
			next: () => (session.devMode = toggle.checked),
			error: () => (toggle.checked = session.devMode),
		});
	}

	/** Opens the shared confirm dialog and runs the action on yes. */
	private confirm(message: string, action: () => void) {
		this.dialog
			.open(ConfirmDialogComponent, { data: { title: 'ADMIN.TITLE', message } })
			.afterClosed()
			.subscribe((result) => result === 'btnConfirm' && action());
	}

	/** Turns per-collection counts into a translated "events: 3, surveys: 1" line. */
	private format(counts: AdminCounts): string {
		return (
			Object.entries(counts)
				.map(([name, count]) => `${this.i18nService.instant('ADMIN.COLLECTION.' + name)}: ${count}`)
				.join(', ') || '0'
		);
	}
}
