import { Component, HostListener, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { combineLatest, map, scan, startWith, Subscription, take } from 'rxjs';
import { GameStateService } from '../services/api/game-state.service';
import { environment } from '../../environments/environment';
import { MatDialog } from '@angular/material/dialog';
import { SnackbarService } from '../services/snackbar.service';
import { GAME_STATUS, GAME_TYPE, PLAYER_STATUS, IO, CREDIT_QUESTION_ANSWER, DB_EVENTS } from '@geco/shared';
import { InformationDialogComponent } from '../dialogs/information-dialog/information-dialog.component';
import { ConfirmDialogComponent } from '../dialogs/confirm-dialog/confirm-dialog.component';
import { I18nService } from '../services/i18n.service';
import { ThemesService } from '../services/themes.service';
import { WebSocketService } from '../services/web-socket.service';
import { formatAvatarCode } from '../services/avatarCode';
import { ReJoinQrDialogComponent } from '../dialogs/re-join-qr-dialog/re-join-qr-dialog.component';
import { TranslateService } from '@ngx-translate/core';
import { MASTER_GAME_STATUS } from '../services/gameStatus';
import * as _ from 'lodash-es';
import { GecoEventV2 } from '../models/geco-event';
import { creditOffer, formatCountdown, isCreditActive, nextDUInMs } from '../services/economy';
import { FEED_LINES, feedEvents } from './feed';

@Component({
	selector: 'app-master-board',
	templateUrl: './master-board.component.html',
	styleUrls: ['./master-board.component.scss'],
})
export class MasterBoardComponent implements OnInit, OnDestroy {
	private subscription: Subscription | undefined;
	protected readonly CREATED = GAME_STATUS.CREATED;
	protected readonly INITIALIZED = GAME_STATUS.INITIALIZED;
	protected readonly PLAYING = GAME_STATUS.PLAYING;
	protected readonly PAUSED = GAME_STATUS.PAUSED;
	protected readonly STOPPED = GAME_STATUS.STOPPED;
	protected readonly DEBT = GAME_TYPE.DEBT;
	protected readonly JUNE = GAME_TYPE.JUNE;
	protected readonly DEAD = PLAYER_STATUS.DEAD;
	protected readonly PENDING = CREDIT_QUESTION_ANSWER.PENDING;
	protected readonly environment = environment;
	protected readonly GAME_STATUS_DISPLAY = MASTER_GAME_STATUS;

	readonly themeKeys = this.themesService.getThemesKeys();
	coinRotate = false;
	ringDiameter = this.ringDiameterForViewport();

	sessionId = '';
	gameStateId = '';
	shortId = '';

	// Reactive state from service
	masterConnection$ = this.gameStateService.masterConnection$;
	gameState$ = this.gameStateService.gameState$;
	rules$ = this.gameStateService.rules$;
	session$ = this.gameStateService.session$;
	// Timer state from service
	timerProgress$ = this.gameStateService.timerProgress$;
	minutes$ = this.gameStateService.minutes$;
	seconds$ = this.gameStateService.seconds$;
	playersAC$ = this.gameStateService.playersAC$;
	vm$ = combineLatest({
		gameState: this.gameState$,
		rules: this.rules$,
		session: this.session$,
		timerProgress: this.timerProgress$,
		minutes: this.minutes$,
		seconds: this.seconds$,
	});

	lives$ = this.playersAC$.pipe(
		map((players) =>
			players
				.filter((p) => p.status !== PLAYER_STATUS.DEAD)
				.map((p) => ({ ...p, secondLife: players.some((o) => o.avatarIdx === p.avatarIdx && o.idx < p.idx) }))
		)
	);

	economy$ = combineLatest({
		gameState: this.gameState$,
		rules: this.rules$,
		players: this.playersAC$,
		credits: this.gameStateService.credits$,
		minutes: this.minutes$,
		seconds: this.seconds$,
	}).pipe(map((vm) => this.economyOf(vm)));

	feed$ = combineLatest([
		this.gameStateService.liveEvents$.pipe(
			scan((kept: GecoEventV2[], incoming: GecoEventV2[]) => feedEvents([...incoming, ...kept]), []),
			startWith([] as GecoEventV2[])
		),
		this.playersAC$,
	]).pipe(map(([events, players]) => events.map((e) => this.feedLine(e, players))));

	constructor(
		private route: ActivatedRoute,
		private gameStateService: GameStateService,
		private snackbarService: SnackbarService,
		private translate: TranslateService,
		private router: Router,
		private i18nService: I18nService,
		private wsService: WebSocketService,
		private themesService: ThemesService,
		public dialog: MatDialog
	) {
		this.i18nService.loadNamespace('master');
	}

	ngOnDestroy(): void {
		this.gameStateService.leaveRooms();
		this.gameStateService.offAll();
		if (this.subscription) this.subscription.unsubscribe();
	}

	ngOnInit(): void {
		this.subscription = this.wsService.reconnected$.subscribe(() => this.gameStateService.refreshMasterState());
		this.subscription.add(this.route.params.subscribe((params) => {
			this.sessionId = params['sessionId'];
			this.gameStateId = params['gameStateId'];

			// Load game state through the service (fetches data + initializes socket)
			this.gameStateService.loadForMaster(this.sessionId, this.gameStateId, true);

			this.subscription?.add(
				this.session$.subscribe((session: any) => {
					this.shortId = session?.shortId || '';
				})
			);

			this.wsService.on(IO.GAME.STOPPED, () => {
				this.snackbarService.showNotif(this.i18nService.instant('EVENTS.ROUND_END'));
				this.dialog.open(InformationDialogComponent, {
					data: { message: this.i18nService.instant('EVENTS.ROUND_END'), sound: 'end' },
				});
			});

			this.wsService.on(IO.GAME.DEATH_IS_COMING, () => {
				this.rules$.pipe(take(1)).subscribe((rules) => {
					if (rules.autoDeath) {
						this.snackbarService.showSuccess(this.i18nService.instant('EVENTS.DEATH_PASS'));
					} else {
						this.dialog.open(InformationDialogComponent, {
							data: {
								message: this.i18nService.instant('EVENTS.NEED_DEATH_PASS'),
								sound: './assets/audios/iamdeath.mp3',
							},
						});
					}
				});
			});
		}));
	}

	/** Live economy figures for the projected side panel, in euros for debt money and in DU for free money. */
	private economyOf(vm: { gameState: any; rules: any; players: any[]; credits: any[]; minutes: string; seconds: string }) {
		const alive = vm.players.filter((p) => p.status !== PLAYER_STATUS.DEAD).length;
		const massCoins = vm.gameState?.currentMassMonetary || 0;
		const du = vm.gameState?.currentDU || 0;
		const isJune = vm.rules.typeMoney === GAME_TYPE.JUNE;
		const mass = isJune && du > 0 ? massCoins / du : massCoins;
		const remainingMs = ((parseInt(vm.minutes, 10) || 0) * 60 + (parseInt(vm.seconds, 10) || 0)) * 1000;
		const nextDuMs = nextDUInMs(vm.rules, remainingMs);
		const duIntervalMs = (vm.rules.timerDUInterval || 60) * 1000;
		return {
			mass,
			avg: alive ? mass / alive : 0,
			currencyKey: isJune ? 'CURRENCY.DU' : 'CURRENCY.EURO',
			terms: creditOffer(alive ? massCoins / alive : 0, vm.rules),
			creditsCount: vm.credits.filter((c) => isCreditActive(c)).length,
			nextDuLabel: formatCountdown(nextDuMs),
			nextDuProgress: nextDuMs ? Math.round((1 - nextDuMs / duIntervalMs) * 100) : 0,
		};
	}

	/** Turns a raw game event into one short translated line, naming players by their avatar. */
	private feedLine(event: GecoEventV2, players: any[]): { key: string; params: Record<string, string>; tone: string } {
		const nameOf = (idx?: string) => players.find((p) => String(p.idx) === String(idx))?.avatar?.name || '?';
		return {
			...FEED_LINES[event.typeEvent],
			params: {
				name: nameOf(event.typeEvent === DB_EVENTS.PRODUCTION ? event.emitter : event.receiver),
				buyer: nameOf(event.emitter),
				seller: nameOf(event.receiver),
			},
		};
	}

	resetGame(rulesIdx: number) {
		this.session$.pipe(take(1)).subscribe((session) => {
			this.gameStateService.resetGame(this.gameStateId, session._id, rulesIdx).subscribe((data) => {
				this.snackbarService.showSuccess(this.i18nService.instant('MASTER.SAVED'));
			});
		});
	}

	goBackToLobby() {
		this.router.navigate(['/session', this.sessionId]);
	}

	getPlayerStateUrl(playerState: any) {
		return (
			environment.WEB_HOST +
			'player/' +
			this.sessionId +
			'/' +
			playerState.avatarIdx +
			'/' +
			this.gameStateId +
			'/' +
			playerState.idx
		);
	}

	copyPlayerLink(playerState: any): void {
		const url = this.getPlayerStateUrl(playerState);
		navigator.clipboard.writeText(url);
		this.snackbarService.showSuccess(this.i18nService.instant('EVENTS.COPY_SUCCESS'));
	}

	copyAvatarCode(playerState: any): void {
		navigator.clipboard.writeText(formatAvatarCode(this.shortId, playerState.avatarIdx));
		this.snackbarService.showSuccess(this.i18nService.instant('EVENTS.COPY_SUCCESS'));
	}

	reJoin(playerState: any): void {
		this.dialog.open(ReJoinQrDialogComponent, {
			data: {
				text: playerState.avatar?.name || '',
				url: this.getPlayerStateUrl(playerState),
			},
		});
	}

	qrCodeBank(): void {
		let title = '';
		this.translate.get('MASTER.GAME_TABLE_VIEW').subscribe((text) => {
			title = text;
		});

		this.dialog.open(ReJoinQrDialogComponent, {
			data: {
				text: title,
				url: environment.WEB_HOST + 'table/' + this.sessionId + '/' + this.gameStateId,
			},
		});
	}

	/** Recomputes the timer ring when the window is resized or the screen is rotated. */
	@HostListener('window:resize')
	onResize(): void {
		this.ringDiameter = this.ringDiameterForViewport();
	}

	/** Timer ring size: a share of the width (larger when the timer has its own row), capped by the height. */
	private ringDiameterForViewport(): number {
		const ownRow = window.innerHeight > window.innerWidth || window.innerWidth < 1100;
		const byWidth = window.innerWidth * (ownRow ? 0.46 : 0.22);
		return Math.round(Math.max(200, Math.min(byWidth, window.innerHeight * 0.38, 520)));
	}

	goToAdmin() {
		window.open('table/' + this.sessionId + '/' + this.gameStateId, '_blank');
	}

	toggleCoinRotate() {
		this.coinRotate = !this.coinRotate;
	}

	refresh() {
		window.location.reload();
	}

	initGame() {
		this.gameStateService.init(this.gameStateId).subscribe({
			next: (result: any) => {
				if (result.gameState.status === this.INITIALIZED) {
					this.snackbarService.showSuccess(this.i18nService.instant('MASTER.CARDS_DISTRIBUTED'));
				}
			},
			error: (err: any) => {
				this.snackbarService.showError(this.i18nService.instant('ERROR.DISTRIBUTE_CARDS'));
			},
		});
	}

	/** Asks the animator to confirm, then switches the theme on every player's screen. */
	changeTheme(theme: string, currentTheme: string) {
		if (theme === currentTheme) return;
		const confirmRef = this.dialog.open(ConfirmDialogComponent, {
			data: {
				title: this.i18nService.instant('MASTER.CHANGE_THEME'),
				message: this.i18nService.instant('MASTER.CHANGE_THEME_CONFIRM', {
					theme: this.i18nService.instant(theme),
				}),
				labelBtnCancel: this.i18nService.instant('CANCEL'),
				labelBtnConfirm: this.i18nService.instant('MASTER.CONFIRM'),
				styleBtnConfirm: 'accent',
			},
		});
		confirmRef.afterClosed().subscribe((result) => {
			if (result !== 'btnConfirm') return;
			this.gameStateService.changeTheme(theme).subscribe(() => {
				this.snackbarService.showSuccess(this.i18nService.instant('MASTER.THEME_CHANGED'));
			});
		});
	}

	// Auto-bank: broadcast the opening First Credit Question to all players.
	askFirstCredit() {
		const confirmRef = this.dialog.open(ConfirmDialogComponent, {
			data: {
				title: this.i18nService.instant('MASTER.ASK_FIRST_CREDIT'),
				message: this.i18nService.instant('MASTER.ASK_FIRST_CREDIT_CONFIRM'),
				message2: this.i18nService.instant('MASTER.ASK_FIRST_CREDIT_CONFIRM2'),
				labelBtnConfirm: this.i18nService.instant('MASTER.ASK_FIRST_CREDIT'),
			},
		});
		confirmRef.afterClosed().subscribe((result) => {
			if (result !== 'btnConfirm') return;
			this.gameStateService.askFirstCreditQuestion(this.gameStateId).subscribe({
				next: () => {
					this.gameStateService.markFirstCreditAsked();
					this.snackbarService.showSuccess(this.i18nService.instant('MASTER.FIRST_CREDIT_SENT'));
				},
				error: () => this.snackbarService.showError(this.i18nService.instant('ERROR.UNKNOWN')),
			});
		});
	}


	killUserNow(playerState: any) {
		// TODO: Wire to backend killUser when endpoint is ready
	}
}
