import { Component, OnDestroy, OnInit } from '@angular/core';
import { PLAYER_GAME_STATUS } from '../services/gameStatus';
import { ActivatedRoute } from '@angular/router';
import { BehaviorSubject, Subscription, combineLatest, map, take } from 'rxjs';
import { MatDialog } from '@angular/material/dialog';
import { faArrowLeft, faCircleInfo } from '@fortawesome/free-solid-svg-icons';
import { GameStateService } from '../services/api/game-state.service';
import { I18nService } from '../services/i18n.service';
import { SnackbarService } from '../services/snackbar.service';
import { environment } from '../../environments/environment';
import { Card, ConnectionStatus, Credit, PlayerState } from '../models/gameState';
import { Avatar } from '../models/avatar';
import { getActionIcon, Rules } from '../models/rules';
import { AssistMode, CREDIT_STATUS, GAME_TYPE, PLAYER_STATUS, SEIZURE_TYPE } from '@geco/shared';
import * as _ from 'lodash-es';
import { getBackgroundStyle } from '../services/avatarTools';
import { ContractDialogComponent } from '../dialogs/contract-dialog/contract-dialog.component';
import { FreeMoneyDialogComponent } from '../dialogs/free-money-dialog/free-money-dialog.component';
import { ConfirmDialogComponent } from '../dialogs/confirm-dialog/confirm-dialog.component';
import { SeizureDialogComponent } from '../dialogs/seizure-dialog/seizure-dialog.component';
import { ReJoinQrDialogComponent } from '../dialogs/re-join-qr-dialog/re-join-qr-dialog.component';
import { AssistModeDialogComponent } from '../dialogs/assist-mode-dialog/assist-mode-dialog.component';
import { formatAvatarCode } from '../services/avatarCode';
import { EventService } from '../services/api/event.service';
import { WebSocketService } from '../services/web-socket.service';
import { GecoEventV2 } from '../models/geco-event';
import { LifeRef } from '../services/session-results.service';

type SortKey = 'coins' | 'cards' | 'name';
type ViewMode = 'table' | 'boards';
type SideTab = 'rules' | 'events';

const VIEW_MODE_STORAGE_KEY = 'geco-table-board-view';

export interface TableRow extends PlayerState {
	avatar?: Avatar;
	connection?: ConnectionStatus;
	dedupedCards: Card[];
	nbCards: number;
	debt: number;
	credits: Credit[];
}

@Component({
	selector: 'app-table-board',
	templateUrl: './table-board.component.html',
	styleUrls: ['./table-board.component.scss'],
})
export class TableBoardComponent implements OnInit, OnDestroy {
	protected readonly DEBT = GAME_TYPE.DEBT;
	protected readonly GAME_STATUS_DISPLAY = PLAYER_GAME_STATUS;
	protected readonly JUNE = GAME_TYPE.JUNE;
	protected readonly ALIVE = PLAYER_STATUS.ALIVE;
	protected readonly DEAD = PLAYER_STATUS.DEAD;
	protected readonly PRISON = PLAYER_STATUS.PRISON;
	protected readonly DECOTE = SEIZURE_TYPE.DECOTE;
	protected readonly getActionIcon = getActionIcon;
	protected readonly LEVEL_EMOJIS = ['🟥', '🟨', '🟩', '🟦'];
	faCircleInfo = faCircleInfo;
	faArrowLeft = faArrowLeft;

	getBackgroundStyle = getBackgroundStyle;

	sessionId = '';
	gameStateId = '';
	private subscription: Subscription | undefined;
	private avatars: Avatar[] = [];

	sortBy$ = new BehaviorSubject<SortKey>('coins');
	viewMode: ViewMode = localStorage.getItem(VIEW_MODE_STORAGE_KEY) === 'boards' ? 'boards' : 'table';
	decksOpen = true;
	bankOpen = true;

	sideTab: SideTab | null = null;
	lastSideTab: SideTab = 'events';
	events: GecoEventV2[] = [];
	eventsLoaded = false;
	unreadEvents = 0;
	lives: LifeRef[] = [];
	private livesKey = '';

	masterConnection$ = this.gameStateService.masterConnection$;
	minutes$ = this.gameStateService.minutes$;
	seconds$ = this.gameStateService.seconds$;

	// one card per (weight, letter) with a count badge, like master-admin
	decks$ = this.gameStateService.gameState$.pipe(
		map((gs) => (gs.decks ?? []).map((deck) => this.countOccurrencesAndHideDuplicates([...deck]))),
	);

	rows$ = combineLatest({
		players: this.gameStateService.playersAC$,
		credits: this.gameStateService.credits$,
		sortBy: this.sortBy$,
	}).pipe(map(({ players, credits, sortBy }) => this.buildRows(players, credits, sortBy)));

	vm$ = combineLatest({
		gameState: this.gameStateService.gameState$,
		rules: this.gameStateService.rules$,
		session: this.gameStateService.session$,
		credits: this.gameStateService.credits$,
		rows: this.rows$,
		decks: this.decks$,
		minutes: this.minutes$,
		seconds: this.seconds$,
	}).pipe(
		map((vm) => {
			const alive = vm.rows.filter((r) => r.status !== PLAYER_STATUS.DEAD);
			const dead = vm.rows.filter((r) => r.status === PLAYER_STATUS.DEAD);
			const totalDebt = vm.rows.reduce((sum, r) => sum + r.debt, 0);

			// ── Death queue (planned death order) mapped to avatars ──
			const deathState: any = (vm.gameState as any)?.gameTimers?.deathState;
			const deathQueue: number[] = deathState?.deathQueue ?? [];
			const deathIntervalMs: number = deathState?.deathIntervalMs ?? 0;
			// Resolve each queued avatarIdx to its current (non-dead) life row for display.
			const rowByAvatar = new Map<number, TableRow>();
			for (const r of vm.rows) {
				const existing = rowByAvatar.get(r.avatarIdx);
				if (!existing || (existing.status === PLAYER_STATUS.DEAD && r.status !== PLAYER_STATUS.DEAD)) {
					rowByAvatar.set(r.avatarIdx, r);
				}
			}
			const deathQueueRows = deathQueue.map((ai) => rowByAvatar.get(ai)).filter((r): r is TableRow => !!r);

			// ── Ghost money = coins frozen on dead lives (persist in the mass) ──
			const ghostMoney = dead.reduce((sum, r) => sum + (r.coins || 0), 0);
			const currentDU = vm.gameState.currentDU || 0;
			const ghostMoneyDU = currentDU > 0 ? ghostMoney / currentDU : 0;

			// ── Approx countdown to the next scheduled death (from round-time elapsed) ──
			const totalRoundMs = (vm.rules.roundMinutes || 0) * 60000;
			const remainingMs = ((parseInt(vm.minutes, 10) || 0) * 60 + (parseInt(vm.seconds, 10) || 0)) * 1000;
			let nextDeathInMs = 0;
			let deathProgress = 0;
			if (deathIntervalMs > 0 && deathQueue.length > 0 && remainingMs > 0) {
				const intoInterval = Math.max(0, totalRoundMs - remainingMs) % deathIntervalMs;
				nextDeathInMs = deathIntervalMs - intoInterval;
				deathProgress = intoInterval / deathIntervalMs;
			}

			const duIntervalMs = (vm.rules.timerDUInterval || 60) * 1000;
			const nextDUInMs = remainingMs > 0 ? duIntervalMs - (Math.max(0, totalRoundMs - remainingMs) % duIntervalMs) : 0;

			return {
				...vm,
				alive,
				dead,
				connectedCount: vm.rows.filter((r) => r.status !== PLAYER_STATUS.DEAD && r.connection?.isConnected)
					.length,
				totalTokens: vm.rows.reduce(
					(sum, r) => (r.status !== PLAYER_STATUS.DEAD ? sum + (r.actionTokens ?? 0) : sum),
					0,
				),
				activeCreditsCount: vm.credits.filter((c) => this.isCreditActive(c)).length,
				totalDebt,
				avgCurrency: alive.length ? (vm.gameState.currentMassMonetary || 0) / alive.length : 0,
				currentRate: vm.rules.autoBank
					? this.autoBankRate(alive.length ? (vm.gameState.currentMassMonetary || 0) / alive.length : 0, vm.rules)
					: null,
				deathQueueRows,
				deathQueueCount: deathQueue.length,
				ghostMoney,
				ghostMoneyDU,
				nextDeathLabel: this.formatDeathCountdown(nextDeathInMs),
				nextDULabel: this.formatDeathCountdown(nextDUInMs),
				deathProgressPct: Math.round(deathProgress * 100),
			};
		}),
	);

	constructor(
		private route: ActivatedRoute,
		private gameStateService: GameStateService,
		private i18nService: I18nService,
		private snackbarService: SnackbarService,
		private dialog: MatDialog,
		private eventService: EventService,
		private wsService: WebSocketService,
	) {
		this.i18nService.loadNamespace('action');
		this.i18nService.loadNamespace('master');
		this.i18nService.loadNamespace('table');
		this.i18nService.loadNamespace('bank');
		this.i18nService.loadNamespace('option');
	}

	ngOnInit(): void {
		this.subscription = this.route.params.subscribe((params) => {
			this.sessionId = params['sessionId'];
			this.gameStateId = params['gameStateId'];
			// isTable=true: join the omniscient table room so every player/credit/deck sync lands here (ADR-0008)
			this.gameStateService.loadForMaster(this.sessionId, this.gameStateId, true);
		});

		// Keep a local avatar list for snackbar naming.
		this.subscription.add(this.gameStateService.session$.subscribe((s) => (this.avatars = s?.avatars ?? [])));

		this.subscription.add(
			this.gameStateService.liveEvents$.subscribe((incoming) => {
				const added = this.mergeEvents(incoming);
				if (this.sideTab !== 'events') this.unreadEvents += added;
			}),
		);
		this.subscription.add(this.rows$.subscribe((rows) => this.updateLives(rows)));
		this.subscription.add(this.wsService.reconnected$.subscribe(() => this.catchUpAfterReconnect()));

		// Announce each death/reincarnation to the animator.
		this.subscription.add(
			this.gameStateService.reincarnation$.subscribe((e) => {
				const name = this.avatarName(e.avatarIdx);
				this.snackbarService.showNotif(this.i18nService.instant('TABLE.PLAYER_REINCARNATED', { name }));
			}),
		);
	}

	ngOnDestroy(): void {
		this.gameStateService.leaveRooms();
		this.gameStateService.offAll();
		if (this.subscription) this.subscription.unsubscribe();
	}

	/** Opens the side panel on a tab, fetching the game's past events the first time Events is shown. */
	openSide(tab: SideTab): void {
		this.sideTab = tab;
		this.lastSideTab = tab;
		if (tab !== 'events') return;
		this.unreadEvents = 0;
		if (this.eventsLoaded) return;
		this.eventsLoaded = true;
		this.eventService.getByGameStateId(this.gameStateId).subscribe((events) => this.mergeEvents(events));
	}

	/** Reloads the game and, once the events panel was opened, the events emitted while the socket was down. */
	private catchUpAfterReconnect(): void {
		this.gameStateService.refreshMasterState();
		if (!this.eventsLoaded) return;
		this.eventService.getByGameStateId(this.gameStateId).subscribe((events) => {
			const added = this.mergeEvents(events);
			if (this.sideTab !== 'events') this.unreadEvents += added;
		});
	}

	/** Closes the side panel. */
	closeSide(): void {
		this.sideTab = null;
	}

	/**
	 * Adds events not seen yet (by `_id`) and keeps the list newest first.
	 * @returns how many events were new
	 */
	private mergeEvents(incoming: GecoEventV2[]): number {
		const known = new Set(this.events.map((e) => String(e._id)));
		const fresh = incoming.filter((e) => !known.has(String(e._id)));
		if (!fresh.length) return 0;
		this.events = [...this.events, ...fresh].sort(
			(a, b) => new Date(b.at).getTime() - new Date(a.at).getTime() || String(b._id).localeCompare(String(a._id)),
		);
		return fresh.length;
	}

	/** Rebuilds the lives the events panel names actors with, only when a life was added or renamed. */
	private updateLives(rows: TableRow[]): void {
		const sorted = [...rows].sort((a, b) => a.idx - b.idx);
		const key = sorted.map((r) => `${r.idx}:${r.avatar?.name}:${r.status}`).join('|');
		if (key === this.livesKey) return;
		this.livesKey = key;
		const ordinals = new Map<number, number>();
		this.lives = sorted.map((r) => {
			const ordinal = (ordinals.get(r.avatarIdx) ?? 0) + 1;
			ordinals.set(r.avatarIdx, ordinal);
			return {
				idx: r.idx,
				avatarIdx: r.avatarIdx,
				name: r.avatar?.name || `#${r.avatarIdx}`,
				color: '#888888',
				ordinal,
				status: String(r.status ?? ''),
				gameStateId: this.gameStateId,
			};
		});
	}

	/**
	 * Terms the auto-bank offers at this average money: the deepest tier whose threshold the
	 * average is below, else the default credit. Mirrors the back's `computeEffectiveRate`.
	 */
	private autoBankRate(avg: number, rules: Rules): { amount: number; interest: number; pct: number; tier: number } {
		const schedule = [...(rules.rateSchedule ?? [])].sort((a, b) => b.threshold - a.threshold);
		let tier = -1;
		while (tier + 1 < schedule.length && avg < schedule[tier + 1].threshold) tier++;
		const terms = tier >= 0 ? schedule[tier] : { amount: rules.defaultCreditAmount, interest: rules.defaultInterestAmount };
		return {
			amount: terms.amount,
			interest: terms.interest,
			pct: terms.amount > 0 ? Math.round((terms.interest / terms.amount) * 100) : 0,
			tier,
		};
	}

	/** mm:ss (or ss) countdown label for the next scheduled death. */
	formatDeathCountdown(ms: number): string {
		if (!ms || ms <= 0) return '';
		const total = Math.ceil(ms / 1000);
		const m = Math.floor(total / 60);
		const s = total % 60;
		return m > 0 ? `${m}:${s.toString().padStart(2, '0')}` : `${s}s`;
	}

	/** Best-effort avatar display name for snackbars. */
	private avatarName(avatarIdx: number): string {
		return this.avatars.find((a) => a.idx === avatarIdx)?.name || `#${avatarIdx}`;
	}

	// ── rows ─────────────────────────────────────────────────────────────────────

	private buildRows(players: any[], credits: Credit[], sortBy: SortKey): TableRow[] {
		const rows: TableRow[] = players.map((ps) => {
			const playerCredits = credits.filter((c) => c.playerStateIdx === ps.idx);
			const active = playerCredits.filter((c) => this.isCreditActive(c));
			const closed = playerCredits
				.filter((c) => c.status === CREDIT_STATUS.DONE || c.status === CREDIT_STATUS.CANCELED)
				.sort((a, b) => new Date(b.endAt).getTime() - new Date(a.endAt).getTime());
			return {
				...ps,
				dedupedCards: this.countOccurrencesAndHideDuplicates([...(ps.cards ?? [])]),
				nbCards: (ps.cards ?? []).length,
				// active first, then closed (greyed) history
				credits: [...active, ...closed],
				debt: active.reduce((sum, c) => sum + c.amount + c.interest, 0),
			};
		});
		return rows.sort((a, b) => {
			const aDead = a.status === PLAYER_STATUS.DEAD ? 1 : 0;
			const bDead = b.status === PLAYER_STATUS.DEAD ? 1 : 0;
			if (aDead !== bDead) return aDead - bDead;
			if (sortBy === 'coins') return b.coins - a.coins;
			if (sortBy === 'cards') return b.nbCards - a.nbCards;
			return (a.name || '').localeCompare(b.name || '', 'fr');
		});
	}

	countOccurrencesAndHideDuplicates(cards: Card[]): Card[] {
		cards = _.orderBy(cards, ['weight', 'letter'], ['asc', 'asc']);
		const countByResult = _.countBy(cards, (c: Card) => c.weight + '-' + c.letter);
		const seen: string[] = [];
		// Return new objects: `cards` here shares Card references with playersAC$ (e.g. the
		// seizure dialog's playerCards), so mutating `count`/`displayed` in place used to leak
		// this row-summary badge count onto cards shown individually elsewhere.
		return cards.map((c) => {
			const countKey = c.weight + '-' + c.letter;
			const count = countByResult[countKey] || 0;
			const alreadySeen = seen.includes(countKey);
			const displayed = !alreadySeen;
			if (!alreadySeen) seen.push(countKey);
			return { ...c, count, displayed };
		});
	}

	// ── credits ──────────────────────────────────────────────────────────────────

	isCreditActive(credit: Credit): boolean {
		return (
			credit.status === CREDIT_STATUS.RUNNING ||
			credit.status === CREDIT_STATUS.REQUESTING ||
			credit.status === CREDIT_STATUS.PAUSED ||
			credit.status === CREDIT_STATUS.IDLE ||
			credit.status === CREDIT_STATUS.FAULT
		);
	}

	private alivePlayers$() {
		return this.gameStateService.playersAC$.pipe(map((players) => players.filter((p) => p.status === this.ALIVE)));
	}

	/** Chip menu callback: route the per-credit action to its dialog flow. */
	onChipAction(event: { action: string; credit: Credit }): void {
		if (event.action === 'cancel') {
			this.cancelCredit(event.credit);
		} else if (event.action === 'seize') {
			this.seizureProcedure(event.credit);
		}
	}

	// ── bank actions ───────────────────────────────────────────────────────────────

	/** Give a credit. When `player` is set (launched from a row) the target is pre-filled + locked. */
	showContract(player?: any): void {
		const dialogRef = this.dialog.open(ContractDialogComponent, {
			data: {
				rules: this.gameStateService.rules$,
				players: this.alivePlayers$(),
				player,
				gameStateId: this.gameStateId,
			},
		});
		dialogRef.afterClosed().subscribe((contrat) => {
			if (contrat) {
				this.gameStateService.createCredit(contrat);
			}
		});
	}

	creditForAll(): void {
		const dialogRef = this.dialog.open(ConfirmDialogComponent, {
			data: {
				title: this.i18nService.instant('BANK.CREDIT_FOR_ALL'),
				message: this.i18nService.instant('BANK.CREDIT_FOR_ALL_MESSAGE'),
			},
		});
		dialogRef.afterClosed().subscribe((result) => {
			if (result === 'btnConfirm') {
				this.gameStateService.creditForAll();
			}
		});
	}

	/** Free money. When `player` is set (launched from a row) the target is pre-filled + locked. */
	freeMoney(player?: any): void {
		const dialogRef = this.dialog.open(FreeMoneyDialogComponent, {
			data: {
				players: this.alivePlayers$(),
				player,
			},
		});
		dialogRef.afterClosed().subscribe((give) => {
			if (give && give.amount > 0) {
				this.gameStateService.giveFreeMoney(give);
			}
		});
	}

	cancelCredit(credit: Credit): void {
		const dialogRef = this.dialog.open(ConfirmDialogComponent, {
			data: {
				title: this.i18nService.instant('CREDIT.CANCEL'),
				message: this.i18nService.instant('CREDIT.CANCEL_MESSAGE', {
					amount: credit.amount,
					username: this.gameStateService.getAvatar(credit.playerStateIdx)?.name,
				}),
				message2: this.i18nService.instant('CREDIT.CANCEL_MESSAGE2', { amount: credit.amount }),
			},
		});
		dialogRef.afterClosed().subscribe((result) => {
			if (result === 'btnConfirm') {
				this.gameStateService.cancelCredit(credit);
			}
		});
	}

	seizureProcedure(credit: Credit): void {
		combineLatest({
			rules: this.gameStateService.rules$,
			playersAC: this.gameStateService.playersAC$,
		})
			.pipe(take(1))
			.subscribe(({ rules, playersAC }) => {
				const targetPlayer = playersAC.find((p) => p.idx === credit.playerStateIdx);
				if (!targetPlayer) {
					this.snackbarService.showError('ERROR.PLAYER_NOT_FOUND');
					return;
				}
				const confDialogRef = this.dialog.open(SeizureDialogComponent, {
					data: {
						credit,
						seizureType: rules.seizureType,
						seizureCosts: rules.seizureCosts,
						seizureDecote: rules.seizureDecote,
						timerPrison: rules.timerPrison,
						playerState: targetPlayer,
						// Copy the array: the dialog's cdkDropList drag/drop (transferArrayItem)
						// splices items between playerCards/seizureCards in place — passing the
						// live reference mutated the shared player state on every drag, even on Cancel.
						playerCards: [...(targetPlayer.cards || [])],
						playerCoins: targetPlayer.coins || 0,
						avatar: targetPlayer.avatar,
					},
				});
				confDialogRef.afterClosed().subscribe((seizure) => {
					if (seizure) {
						this.gameStateService.seizureOnCredit(seizure, credit);
					} else {
						this.snackbarService.showError('ERROR.SEIZURE_CANCELLED');
					}
				});
			});
	}

	breakFree(playerStateIdx: number): void {
		this.gameStateService.prisonBreak(playerStateIdx);
	}

	killPlayer(row: TableRow): void {
		const dialogRef = this.dialog.open(ConfirmDialogComponent, {
			data: {
				title: this.i18nService.instant('MASTER.KILL_USER'),
				message: this.i18nService.instant('MASTER.KILL_CONFIRM', { username: row.avatar?.name }),
			},
		});
		dialogRef.afterClosed().subscribe((result) => {
			if (result === 'btnConfirm') {
				this.gameStateService.killPlayer(row.idx);
			}
		});
	}

	// ── ui ───────────────────────────────────────────────────────────────────────

	setSort(key: SortKey): void {
		this.sortBy$.next(key);
	}

	setViewMode(mode: ViewMode): void {
		this.viewMode = mode;
		localStorage.setItem(VIEW_MODE_STORAGE_KEY, mode);
	}

	refresh(): void {
		window.location.reload();
	}

	refreshPlayer(row: TableRow): void {
		this.gameStateService.refreshPlayer(this.gameStateId, row.idx).subscribe(() => {
			this.snackbarService.showSuccess(this.i18nService.instant('AVATAR.UPDATED'));
		});
	}

	refreshAllPlayers(): void {
		this.gameStateService.refreshAllPlayers(this.gameStateId).subscribe(() => {
			this.snackbarService.showSuccess(this.i18nService.instant('AVATAR.UPDATED'));
		});
	}

	/** Opens the player's board, in a new tab or in the current one. */
	playUser(row: TableRow, newTab: boolean): void {
		// If the player is live on their own device, ask how to attach: co-exist,
		// take-over, or kick (ADR-0010). Otherwise just open their board.
		if (row.connection?.isConnected) {
			this.dialog
				.open(AssistModeDialogComponent, { data: { playerName: row.avatar?.name } })
				.afterClosed()
				.subscribe((mode: AssistMode | undefined) => {
					if (mode) {
						this.openUrl(this.getPlayerStateUrl(row, mode), newTab);
					}
				});
		} else {
			this.openUrl(this.getPlayerStateUrl(row), newTab);
		}
	}

	/** Opens a URL in a new tab or in the current one. */
	private openUrl(url: string, newTab: boolean): void {
		if (newTab) {
			window.open(url, '_blank');
		} else {
			window.location.href = url;
		}
	}

	copyPlayerLink(row: TableRow): void {
		navigator.clipboard.writeText(this.getPlayerStateUrl(row));
		this.snackbarService.showSuccess(this.i18nService.instant('EVENTS.COPY_SUCCESS'));
	}

	copyAvatarCode(shortId: string | undefined, row: TableRow): void {
		if (!shortId) {
			return;
		}
		navigator.clipboard.writeText(formatAvatarCode(shortId, row.avatarIdx));
		this.snackbarService.showSuccess(this.i18nService.instant('EVENTS.COPY_SUCCESS'));
	}

	reJoin(row: TableRow): void {
		this.dialog.open(ReJoinQrDialogComponent, {
			data: {
				text: row.avatar?.name || '',
				url: this.getPlayerStateUrl(row),
			},
		});
	}

	getPlayerStateUrl(row: TableRow, assistMode?: AssistMode): string {
		const url =
			environment.WEB_HOST +
			'player/' +
			this.sessionId +
			'/' +
			row.avatarIdx +
			'/' +
			this.gameStateId +
			'/' +
			row.idx;
		return assistMode ? `${url}?assist=${assistMode}` : url;
	}

	/** Converts a stored balance to the unit shown on the board: DU for June, unchanged for debt. */
	displayCoins(coins: number, typeMoney: string, currentDU?: number): number {
		return typeMoney === GAME_TYPE.JUNE && currentDU && currentDU > 0 ? coins / currentDU : coins;
	}

	trackByRow(index: number, row: TableRow): number {
		return row.idx;
	}

	trackByCard(index: number, card: Card): string {
		return card.key;
	}

	trackByCredit(index: number, credit: Credit): string {
		return credit.id;
	}
}
