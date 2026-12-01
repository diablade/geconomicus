import { Injectable } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { catchError, Observable, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ERROR, ErrorService } from '../error.service';

export const ADMIN_COLLECTIONS = ['sessions', 'gameStates', 'events', 'surveys'] as const;
export type AdminCollection = (typeof ADMIN_COLLECTIONS)[number];
export type AdminCounts = Partial<Record<AdminCollection, number>>;

const TOKEN_KEY = 'adminToken';

@Injectable({
	providedIn: 'root',
})
export class AdminService {
	private token = sessionStorage.getItem(TOKEN_KEY) || '';

	constructor(
		private http: HttpClient,
		private errorService: ErrorService
	) {}

	/** Whether an admin token is held; the back still has the final word on each call. */
	get logged(): boolean {
		return !!this.token;
	}

	/** Headers carrying the admin JWT the back checks on every admin action. */
	private get headers(): HttpHeaders {
		return new HttpHeaders({ Authorization: `Bearer ${this.token}` });
	}

	/** Forgets the token, sending the view back to the password form. */
	logout() {
		this.token = '';
		sessionStorage.removeItem(TOKEN_KEY);
	}

	/** Shows the back's error, reading its JSON body even on text responses, and logs out when it refused the token. */
	private fail(err: HttpErrorResponse, fallback: string) {
		if (err.status === 401) this.logout();
		let error = err.error;
		try {
			error = typeof error === 'string' ? JSON.parse(error) : error;
		} catch {}
		return this.errorService.handleError(new HttpErrorResponse({ ...err, error, url: err.url ?? undefined }), ERROR, fallback);
	}

	/** Trades the password for an admin JWT kept for this browser tab. */
	login(password: string): Observable<{ token: string }> {
		return this.http.post<{ token: string }>(environment.API_HOST + environment.ADMIN.LOGIN, { password }).pipe(
			tap(({ token }) => {
				this.token = token;
				sessionStorage.setItem(TOKEN_KEY, token);
			}),
			catchError((err) => this.errorService.handleError(err, ERROR, 'ERROR.ADMIN_UNAUTHORIZED'))
		);
	}

	/** Downloads the chosen collections as Extended JSON text, for one session or all when sessionId is empty. */
	export(collections: AdminCollection[], sessionId: string): Observable<string> {
		return this.http
			.post(
				environment.API_HOST + environment.ADMIN.EXPORT,
				{ collections, sessionId },
				{ headers: this.headers, responseType: 'text' }
			)
			.pipe(catchError((err) => this.fail(err, 'ERROR.ADMIN_EXPORT')));
	}

	/** Sends an export file's text back to be upserted, as text/plain so the back's small JSON body limit does not apply. */
	import(dump: string): Observable<AdminCounts> {
		return this.http
			.post<AdminCounts>(environment.API_HOST + environment.ADMIN.IMPORT, dump, {
				headers: this.headers.set('Content-Type', 'text/plain'),
			})
			.pipe(catchError((err) => this.fail(err, 'ERROR.ADMIN_IMPORT')));
	}

	/** Turns a session's dev mode on or off. */
	setDevMode(sessionId: string, devMode: boolean): Observable<unknown> {
		return this.http
			.put(environment.API_HOST + environment.ADMIN.DEV_MODE, { sessionId, devMode }, { headers: this.headers })
			.pipe(catchError((err) => this.fail(err, 'ERROR.UPDATE')));
	}

	/** Deletes games, events and surveys whose session no longer exists. */
	clean(): Observable<AdminCounts> {
		return this.http
			.post<AdminCounts>(environment.API_HOST + environment.ADMIN.CLEAN, {}, { headers: this.headers })
			.pipe(catchError((err) => this.fail(err, 'ERROR.ADMIN_CLEAN')));
	}

	/** Deletes a session with its games, events and surveys. */
	deleteSession(sessionId: string): Observable<unknown> {
		return this.http
			.post(environment.API_HOST + environment.ADMIN.DELETE_SESSION, { sessionId }, { headers: this.headers })
			.pipe(catchError((err) => this.fail(err, 'ERROR.SESSION_REMOVE_BY_ID')));
	}
}
