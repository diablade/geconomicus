import { Component, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { forkJoin, of, catchError, switchMap, Subscription } from 'rxjs';
import { Chart, ChartConfiguration, ChartDataset } from 'chart.js';
import 'chartjs-adapter-date-fns';
import zoomPlugin from 'chartjs-plugin-zoom';
import { BaseChartDirective } from 'ng2-charts';
import { DB_EVENTS, GAME_TYPE, IO, LK_KEYS, ROOMS, SESSION_STATUS } from '@geco/shared';
import { EventService } from '../services/api/event.service';
import { SurveyService, SurveyAnswer } from '../services/api/survey.service';
import { SessionService } from '../services/api/session.service';
import { GameStateService } from '../services/api/game-state.service';
import { WebSocketService } from '../services/web-socket.service';
import {
	SessionResultsService,
	GameResults,
	IndicatorSeries,
	LifeRef,
	LifeSeries,
	FeelingPoint,
	PodiumEntry,
	SeriesPoint,
	VelocityShape,
} from '../services/session-results.service';
import { GecoEventV2 } from '../models/geco-event';
import { GameState } from '../models/gameState';
import { Rules } from '../models/rules';
import { Session } from '../models/session';
import { Avatar } from '../models/avatar';
import { I18nService } from '../services/i18n.service';
import { AddGameDialogComponent, AddGamePick } from '../dialogs/add-game-dialog/add-game-dialog.component';
import { faArrowLeft, faCircleInfo, faGear } from '@fortawesome/free-solid-svg-icons';
import { feelingsChartData, feelingsChartOptions } from '../services/feelings-chart';

/** One indicator of one game, already formatted for display. */
interface MetricRow {
	/** i18n key ; the template pipes it with params so a language switch redraws the row */
	label: string;
	params?: Record<string, string | number>;
	icon?: string;
	value: string | number;
	growth?: string;
	info?: string;
	unit?: string;
}

/** A chart line tagged with the avatar it belongs to, so merged lives can be toggled together. */
type LifeLine = ChartDataset<'line'> & { avatarIdx?: number };

interface ChartBlock {
	key: string;
	label: string;
	data: ChartConfiguration<'line'>['data'];
	hasSecondaryAxis: boolean;
	hasVelocityAxis?: boolean;
	logY?: boolean;
	options: ChartConfiguration<'line'>['options'];
}

interface ScoreBar {
	entry: PodiumEntry;
	coinsPercent: number;
	cardsPercent: number;
	debtLeftPercent: number;
	debtPercent: number;
}

/** Every score of one game as bars, plus the two markers the bars are read against. */
interface ScoreBoard {
	bars: ScoreBar[];
	average: number;
	deviation: number;
	averagePercent: number;
	deviationPercent: number;
	poverty: number;
	povertyPercent: number;
}

/** One ordering of a game's players, as the podium and as bars. */
interface Ranking {
	podium: PodiumEntry[];
	board?: ScoreBoard;
}

/** Everything one game contributes to the page, in the order the fiche renders it. */
interface GameCard {
	id: string;
	label: string;
	meta: string;
	color: string;
	isJune: boolean;
	game: GameResults;
	primary: MetricRow[];
	specific: MetricRow[];
	behaviours: MetricRow[];
	secondary: MetricRow[];
	ranking: Ranking;
	netRanking?: Ranking;
	duRanking?: Ranking;
	charts: ChartBlock[];
	feelings?: ChartConfiguration<'bubble'>['data'];
	feelingsOpts: ChartConfiguration<'bubble'>['options'];
	othersFeelings?: ChartConfiguration<'bubble'>['data'];
	othersFeelingsOpts: ChartConfiguration<'bubble'>['options'];
	/** name of the session this game was borrowed from — absent for the session's own games */
	origin?: string;
}

Chart.register(zoomPlugin);

const POVERTY_SHARE_OF_MEDIAN = 0.6;

const FOLD_DEFAULTS = {
	metrics: true,
	specific: true,
	behaviour: true,
	secondary: false,
	podium: true,
	chart: true,
	feel: true,
	feelSelf: true,
	feelOthers: true,
	health: false,
};
type FoldSection = keyof typeof FOLD_DEFAULTS;
const FOLD_SECTIONS = Object.keys(FOLD_DEFAULTS) as FoldSection[];

/** Tones that tell games of the same type apart on their chip and sheet. */
const DEBT_TONES = ['#1d5c87', '#2c7fb8', '#6aa9d4', '#9fd0f5'];
const JUNE_TONES = ['#b06407', '#d97e12', '#f0932a', '#f5b970'];

/**
 * ─── SessionResultsCompareComponent ─────────────────────────────────────────
 * Route:  results/:sessionId   (design "fiches" — one card per game, side by side)
 * Reads three sources with distinct roles (docs/adr/0012): each gameState is
 * authoritative for every end-state number, the persisted event stream supplies
 * the curves, and the survey supplies the feelings chart.
 * Games come from the session's `rules` order (docs/adr/0020), so a session may
 * hold any mix of money types and any number of games.
 */
@Component({
	selector: 'app-session-results-compare',
	templateUrl: './session-results-compare.component.html',
	styleUrls: ['./session-results-compare.component.scss'],
})
export class SessionResultsCompareComponent implements OnInit, OnDestroy {
	sessionId!: string;
	sessionName = '';
	location = '';
	sessionEnded = false;

	events: GecoEventV2[] = [];
	answers: SurveyAnswer[] = [];
	avatars: Avatar[] = [];

	cards: GameCard[] = [];
	selected = new Set<string>();
	lives: LifeRef[] = [];
	/** identité stable (recréer ce tableau à chaque cycle casse les clics) */
	games: { id: string; label: string }[] = [];

	scoreBars = new Set<string>();
	debtDeducted = new Set<string>();
	inDu = new Set<string>();
	chartChoice: { [gameStateId: string]: string } = {};
	legends: { [chart: string]: boolean } = {};
	mergedLives: { [chart: string]: boolean } = {};
	zoomable: { [chart: string]: boolean } = {};
	velocitySlice = 30;
	velocityShape: VelocityShape = 'rounded';
	readonly VELOCITY_SHAPES: VelocityShape[] = ['steps', 'rounded', 'smooth'];
	readonly SHAPE_LABELS: Record<VelocityShape, string> = {
		steps: 'RESULTS.COMPARE.SHAPE_STEPS',
		rounded: 'RESULTS.COMPARE.SHAPE_ROUNDED',
		smooth: 'RESULTS.COMPARE.SHAPE_SMOOTH',
	};
	eventsCollapsed = false;
	folds: { [cardSection: string]: boolean } = {};
	faCircleInfo = faCircleInfo;
	faGear = faGear;
	faArrowLeft = faArrowLeft;
	back = { link: ['/'], label: 'MODULE.BACK_HOME' };

	private rules: Rules[] = [];
	private joinedRooms: string[] = [];

	/** Which event each configurable action writes, so an action never played still shows a zero. */
	private readonly ACTION_EVENTS: { [key: string]: string } = {
		give: DB_EVENTS.ACTION_GIVE,
		steal: DB_EVENTS.ACTION_STEAL,
		silentSteal: DB_EVENTS.ACTION_SILENT_STEAL,
		association: DB_EVENTS.ACTION_ASSOCIATION,
		war: DB_EVENTS.ACTION_WAR,
		ong: DB_EVENTS.ACTION_ONG,
	};

	/** Only the icon: the action name is already translated under EVENTS.DB_EVENTS.<type>. */
	private readonly ACTION_ICONS: { [type: string]: string } = {
		[DB_EVENTS.ACTION_GIVE]: '🫴',
		[DB_EVENTS.ACTION_ONG]: '🤝',
		[DB_EVENTS.ACTION_ASSOCIATION]: '👥',
		[DB_EVENTS.ACTION_STEAL]: '💥',
		[DB_EVENTS.ACTION_SILENT_STEAL]: '🤫',
		[DB_EVENTS.ACTION_WAR]: '⚔',
	};

	private readonly INDICATOR_META: {
		[key: string]: { label: string; color: string; dash: boolean; width?: number };
	} = {
		[LK_KEYS.MASS_MONETARY]: { label: 'RESULTS.COMPARE.MONETARY_MASS', color: '#000000', dash: true },
		[LK_KEYS.DU]: { label: 'CURRENCY.DU', color: '#f0932a', dash: true },
		ghostMoney: { label: 'RESULTS.COMPARE.GHOST_MONEY', color: '#9e9e9e', dash: true },
		velocity: { label: 'RESULTS.COMPARE.VELOCITY_PER_MINUTE', color: '#00838f', dash: false, width: 4 },
		goodsInPlay: { label: 'RESULTS.COMPARE.GOODS_IN_PLAY', color: '#2e7d32', dash: true },
		ghostCards: { label: 'RESULTS.COMPARE.GHOST_CARDS', color: '#9e9e9e', dash: true },
		totalDebt: { label: 'RESULTS.COMPARE.TOTAL_DEBT', color: '#b3261e', dash: true },
		[LK_KEYS.BANK_INTEREST_EARNED]: { label: 'RESULTS.COMPARE.INTEREST_EARNED', color: '#8e24aa', dash: true },
		[LK_KEYS.BANK_MONEY_LOST]: { label: 'RESULTS.COMPARE.MONEY_LOST', color: '#d81b60', dash: true },
		[LK_KEYS.BANK_MONEY_DESTROYED]: { label: 'RESULTS.COMPARE.MONEY_DESTROYED', color: '#6d4c41', dash: true },
		[LK_KEYS.BANK_GOODS_EARNED]: { label: 'RESULTS.COMPARE.GOODS_SEIZED', color: '#00897b', dash: true },
	};

	constructor(
		private route: ActivatedRoute,
		private eventService: EventService,
		private surveyService: SurveyService,
		private sessionService: SessionService,
		private gameStateService: GameStateService,
		private wsService: WebSocketService,
		private results: SessionResultsService,
		private i18n: I18nService,
		private dialog: MatDialog
	) {}

	private reconnectSub: Subscription | undefined;

	ngOnInit(): void {
		this.sessionId = this.route.snapshot.params['sessionId'];
		this.back = this.backTarget(history.state?.from);
		this.i18n.loadNamespace('results');
		this.i18n.loadNamespace('events');
		this.i18n.loadNamespace('survey');
		forkJoin({
			session: this.sessionService.getById(this.sessionId).pipe(catchError(() => of(null as Session | null))),
			events: this.eventService.getBySessionId(this.sessionId).pipe(catchError(() => of([] as GecoEventV2[]))),
			answers: this.surveyService.getBySessionId(this.sessionId).pipe(catchError(() => of([] as SurveyAnswer[]))),
		})
			.pipe(
				switchMap((loaded) => {
					this.events = loaded.events ?? [];
					this.answers = loaded.answers ?? [];
					this.applySessionMeta(loaded.session);
					const gameStates = this.rules.map((rule) => this.fetchGameState(rule.gameStateId));
					return gameStates.length ? forkJoin(gameStates) : of([] as (GameState | null)[]);
				})
			)
			.subscribe((gameStates) => {
				this.buildCards(gameStates);
				this.joinFeedbackRooms();
			});
	}

	ngOnDestroy(): void {
		this.wsService.off(IO.SESSION.NEW_FEEDBACK);
		this.reconnectSub?.unsubscribe();
		this.joinedRooms.forEach((room) => this.wsService.leaveRoom(room));
		this.joinedRooms = [];
	}

	/** Picks where the back button leads from the page that opened the results, home by default. */
	private backTarget(from: string | undefined): { link: string[]; label: string } {
		if (from === 'history') return { link: ['/history'], label: 'RESULTS.COMPARE.BACK_HISTORY' };
		if (from === 'session') return { link: ['/session', this.sessionId], label: 'RESULTS.COMPARE.BACK_SESSION' };
		return { link: ['/'], label: 'MODULE.BACK_HOME' };
	}

	private fetchGameState(gameStateId: string) {
		if (!gameStateId) return of(null as GameState | null);
		return this.gameStateService.get(gameStateId, false).pipe(
			catchError(() => of(null)),
			switchMap((payload) => of((payload?.gameState ?? null) as GameState | null))
		);
	}

	private applySessionMeta(session: Session | null): void {
		if (!session) return;
		this.sessionName = session.name ?? '';
		this.location = session.location ?? '';
		this.sessionEnded = String(session.status ?? '') === SESSION_STATUS.ENDED;
		this.avatars = session.avatars ?? [];
		this.rules = (session.gamesRules ?? []).filter((rule) => !!rule.gameStateId);
	}

	/**
	 * Builds one card per played game, in rules order, and selects them all.
	 * Identity comes from the rules index, never from the money type: a session
	 * running two debt games would otherwise collapse them into one.
	 */
	private buildCards(gameStates: (GameState | null)[]): void {
		const seen = { debt: 0, june: 0 };
		this.cards = this.rules
			.map((rule, index) => ({ rule, gameState: gameStates[index] }))
			.filter((pair): pair is { rule: Rules; gameState: GameState } => !!pair.gameState)
			.map(({ rule, gameState }, index) => {
				const isJune = gameState.typeMoney === GAME_TYPE.JUNE;
				const toneIndex = isJune ? seen.june++ : seen.debt++;
				return this.makeCard(rule, gameState, isJune, index + 1, toneIndex, this.events, this.avatars);
			});

		this.selected = new Set(this.cards.map((card) => card.id));
		this.refreshDerived();
	}

	/** Everything one game contributes, computed once against the events and avatars of its own session. */
	private makeCard(
		rule: Rules,
		gameState: GameState,
		isJune: boolean,
		ordinal: number,
		toneIndex: number,
		events: GecoEventV2[],
		avatars: Avatar[],
		origin?: string
	): GameCard {
		const tones = isJune ? JUNE_TONES : DEBT_TONES;
		const game = this.results.compute(gameState, events, avatars, rule.distribInitCards);
		return {
			id: game.gameStateId,
			label: this.i18n.instant(isJune ? 'RESULTS.COMPARE.GAME_JUNE' : 'RESULTS.COMPARE.GAME_DEBT', { n: ordinal }),
			meta: this.metaOf(rule, game, isJune),
			color: tones[toneIndex % tones.length],
			isJune,
			game,
			primary: this.tidy(this.primaryRows(game, isJune)),
			specific: this.tidy(this.specificRows(game, isJune)),
			behaviours: this.tidy(this.behaviourRows(rule, game)),
			secondary: this.tidy(this.secondaryRows(game, isJune)),
			ranking: this.ranking(game.podium, false),
			netRanking: game.podium.some((e) => e.debt > 0) ? this.ranking(game.podium, true) : undefined,
			duRanking:
				isJune && game.synthesis.duFinal ? this.inDuRanking(game.podium, game.synthesis.duFinal) : undefined,
			charts: this.chartsFor(game, isJune),
			feelings: undefined,
			feelingsOpts: {},
			othersFeelings: undefined,
			othersFeelingsOpts: {},
			origin,
		};
	}

	/** Re-derives everything keyed off the card list, after cards are added or removed. */
	private refreshDerived(): void {
		this.cards.forEach((card) => {
			if (!this.chartChoice[card.id]) this.chartChoice[card.id] = card.charts[0]?.key ?? '';
		});
		this.lives = this.cards.flatMap((card) => card.game.lives);
		this.games = this.cards.map((card) => ({
			id: card.id,
			label: card.origin ? `${card.label} — ${card.origin}` : card.label,
		}));
		this.buildFeelings();
	}

	/** Identity line under a fiche title: what was configured, then how long it actually ran. */
	private metaOf(rule: Rules, game: GameResults, isJune: boolean): string {
		const parts: string[] = [];
		if (isJune && rule.tauxCroissance) {
			parts.push(this.i18n.instant('RESULTS.COMPARE.META_GROWTH', { value: rule.tauxCroissance }));
		}
		if (!isJune && rule.defaultInterestAmount) {
			parts.push(this.i18n.instant('RESULTS.COMPARE.META_INTEREST', { value: rule.defaultInterestAmount }));
		}
		if (!isJune && rule.autoBank) parts.push(this.i18n.instant('RESULTS.COMPARE.META_AUTO_BANK'));
		if (rule.roundMax) parts.push(this.i18n.instant('RESULTS.COMPARE.META_ROUNDS', { value: rule.roundMax }));
		if (game.synthesis.durationMin) {
			parts.push(this.i18n.instant('RESULTS.COMPARE.META_MINUTES', { value: game.synthesis.durationMin }));
		}
		return parts.join(' · ');
	}

	get shown(): GameCard[] {
		return this.cards.filter((card) => this.selected.has(card.id));
	}

	/** Counts one game's health problems: rows the two sources disagree on, plus divergences. */
	healthIssues(card: GameCard): number {
		return card.game.health.rows.filter((row) => !row.agrees).length + card.game.health.divergences.length;
	}

	/** Borrows one game of another session, for this visit only. */
	addGame(): void {
		this.dialog
			.open(AddGameDialogComponent, {
				data: { excludeSessionId: this.sessionId, alreadyShown: this.cards.map((card) => card.id) },
			})
			.afterClosed()
			.subscribe((pick?: AddGamePick) => {
				if (pick) this.attach(pick);
			});
	}

	/**
	 * Computes a borrowed game against its OWN session's events and avatars, then drops it
	 * beside the others. Nothing is stored, so a reload comes back to this session's games.
	 */
	private attach(pick: AddGamePick): void {
		const sessionId = String(pick.session._id ?? '');
		const rules = (pick.session.gamesRules ?? []).filter((rule) => !!rule.gameStateId);
		const rule = rules.find((r) => r.gameStateId === pick.gameStateId);
		if (!rule || !sessionId) return;
		forkJoin({
			gameState: this.fetchGameState(pick.gameStateId),
			events: this.eventService.getBySessionId(sessionId).pipe(catchError(() => of([] as GecoEventV2[]))),
			answers: this.surveyService.getBySessionId(sessionId).pipe(catchError(() => of([] as SurveyAnswer[]))),
		}).subscribe(({ gameState, events, answers }) => {
			if (!gameState) return;
			const isJune = gameState.typeMoney === GAME_TYPE.JUNE;
			const card = this.makeCard(
				rule,
				gameState,
				isJune,
				rules.indexOf(rule) + 1,
				this.cards.filter((other) => other.isJune === isJune).length,
				events ?? [],
				pick.session.avatars ?? [],
				pick.session.name || 'autre session'
			);
			this.cards = [...this.cards, card];
			this.selected.add(card.id);
			this.events = [...this.events, ...(events ?? [])];
			this.answers = [...this.answers, ...(answers ?? [])];
			this.refreshDerived();
		});
	}

	/** Drops a borrowed game — the same thing a reload does, since none of it is stored. */
	removeCard(card: GameCard): void {
		if (!card.origin) return;
		this.cards = this.cards.filter((c) => c.id !== card.id);
		this.selected.delete(card.id);
		this.events = this.events.filter((e) => e.gameStateId !== card.id);
		this.answers = this.answers.filter((a) => a.gameStateId !== card.id);
		delete this.chartChoice[card.id];
		this.refreshDerived();
	}

	/** Toggles a game off the page, never letting the last one go. */
	toggle(card: GameCard): void {
		if (this.selected.has(card.id)) {
			if (this.selected.size === 1) return;
			this.selected.delete(card.id);
		} else {
			this.selected.add(card.id);
		}
	}

	/**
	 * The indicators every game has, whatever its money type. Resources count every card
	 * still on the table — the dead keep theirs — so start and end compare like for like.
	 * A June card already carries its price in dividends, so its worth needs no conversion.
	 */
	private primaryRows(game: GameResults, isJune: boolean): MetricRow[] {
		const s = game.synthesis;
		const worthFirst = s.goodsFirst;
		const worthLast = s.goodsInPlay + s.ghostCards;
		const unit = this.i18n.instant(isJune ? 'CURRENCY.DU' : 'CURRENCY.EURO');
		return [
			{ label: 'RESULTS.COMPARE.TRANSACTIONS', icon: '🛒', value: s.transactions },
			{ label: 'RESULTS.COMPARE.PRODUCTIONS', icon: '🏭', value: s.productions },
			{
				label: 'RESULTS.COMPARE.RESOURCES_IN_PLAY',
				icon: '📦',
				value: this.i18n.instant('RESULTS.COMPARE.RESOURCES_RANGE', {
					cardsFirst: s.goodsCountFirst,
					worthFirst: this.num(worthFirst),
					cardsLast: s.goodsCount,
					worthLast: this.num(worthLast),
					unit,
				}),
				growth: this.growth(worthFirst, worthLast),
			},
			{
				label: 'RESULTS.COMPARE.MONETARY_MASS',
				icon: '💰',
				value: this.range(s.massFirst, s.finalMassMonetary),
				growth: this.growth(s.massFirst, s.finalMassMonetary),
				info: isJune ? 'RESULTS.COMPARE.MONETARY_MASS_INFO_JUNE' : 'RESULTS.COMPARE.MONETARY_MASS_INFO_DEBT',
				unit: isJune ? 'CURRENCY.JUNE' : 'CURRENCY.EURO',
			},
			{ label: 'RESULTS.COMPARE.VELOCITY', icon: '🔄', value: s.velocity, info: 'RESULTS.COMPARE.VELOCITY_INFO' },
		];
	}

	/** What only this money type can have — the bank side, or the dividend side. */
	private specificRows(game: GameResults, isJune: boolean): MetricRow[] {
		const s = game.synthesis;
		if (isJune) {
			return [
				{
					label: 'RESULTS.COMPARE.DU',
					icon: '🌞',
					value: this.range(s.duFirst, s.duFinal),
					growth: this.growth(s.duFirst, s.duFinal),
					unit: 'CURRENCY.JUNE',
				},
				{ label: 'RESULTS.COMPARE.DU_COUNT', icon: '🔢', value: s.duCount ?? 0 },
				{
					label: 'RESULTS.COMPARE.GHOST_MONEY_IN_DU',
					icon: '👻',
					value: s.ghostMoneyInDu ?? 0,
					unit: 'CURRENCY.DU',
				},
			];
		}
		return [
			{
				label: 'RESULTS.COMPARE.TOTAL_DEBT',
				icon: '💳',
				value: this.range(s.debtFirst, s.totalDebt),
				growth: this.growth(s.debtFirst, s.totalDebt),
				unit: 'CURRENCY.EURO',
			},
			{ label: 'RESULTS.COMPARE.CREDITS_TAKEN', icon: '🏦', value: s.creditsTaken ?? 0 },
			{
				label: 'RESULTS.COMPARE.INTEREST_EARNED',
				icon: '💸',
				value: s.interestPaid ?? 0,
				info: 'RESULTS.COMPARE.INTEREST_EARNED_INFO',
				unit: 'CURRENCY.EURO',
			},
			{
				label: 'RESULTS.COMPARE.SEIZURES',
				icon: '🔒',
				value: s.seizures ?? 0,
				info: 'RESULTS.COMPARE.SEIZURES_INFO',
			},
			{
				label: 'RESULTS.COMPARE.MONEY_LOST',
				icon: '📉',
				value: s.bankMoneyLost ?? 0,
				info: 'RESULTS.COMPARE.MONEY_LOST_INFO',
				unit: 'CURRENCY.EURO',
			},
			{
				label: 'RESULTS.COMPARE.MONEY_DESTROYED',
				icon: '🔥',
				value: s.bankMoneyDestroyed ?? 0,
				info: 'RESULTS.COMPARE.MONEY_DESTROYED_INFO',
				unit: 'CURRENCY.EURO',
			},
			{
				label: 'RESULTS.COMPARE.GOODS_SEIZED',
				icon: '📥',
				value: s.bankGoodsEarned ?? 0,
				info: 'RESULTS.COMPARE.GOODS_SEIZED_INFO',
				unit: 'CURRENCY.EURO',
			},
		];
	}

	/** Everything worth keeping but not worth the top of the fiche, including the good and bad actions. */
	private secondaryRows(game: GameResults, isJune: boolean): MetricRow[] {
		const s = game.synthesis;
		const money = isJune ? 'CURRENCY.JUNE' : 'CURRENCY.EURO';
		const rows: MetricRow[] = [
			{ label: 'RESULTS.COMPARE.EXCHANGED_VALUE', icon: '💱', value: s.totalExchangedValue, unit: money },
			{ label: 'RESULTS.COMPARE.AVERAGE_MONEY', icon: '📊', value: s.averageMoney, unit: money },
			{
				label: 'RESULTS.COMPARE.GHOST_MONEY',
				icon: '👻',
				value: s.ghostMoney,
				info: 'RESULTS.COMPARE.GHOST_MONEY_INFO',
				unit: money,
			},
			{
				label: 'RESULTS.COMPARE.GHOST_CARDS',
				icon: '🎴',
				value: s.ghostCards,
				info: 'RESULTS.COMPARE.GHOST_CARDS_INFO',
				unit: isJune ? 'CURRENCY.DU' : 'CURRENCY.EURO',
			},
			{ label: 'RESULTS.COMPARE.PLAYERS', icon: '🎮', value: s.avatars },
			{ label: 'RESULTS.COMPARE.LIVES', icon: '💓', value: s.lives },
			{ label: 'RESULTS.COMPARE.DEATHS', icon: '💀', value: s.deaths },
			{ label: 'RESULTS.COMPARE.REBIRTHS', icon: '🌱', value: s.rebirths },
		];
		const cd = !isJune ? s.creditDecisions : undefined;
		if (cd) {
			rows.push(
				{ label: 'RESULTS.COMPARE.FIRST_CREDIT_SINGLE', icon: '✅', value: cd.acceptSingle },
				{ label: 'RESULTS.COMPARE.FIRST_CREDIT_DOUBLE', icon: '⏫', value: cd.acceptDouble },
				{ label: 'RESULTS.COMPARE.FIRST_CREDIT_DECLINE', icon: '❌', value: cd.decline },
				{ label: 'RESULTS.COMPARE.FIRST_CREDIT_NO_ANSWER', icon: '❔', value: cd.noAnswer },
				{ label: 'RESULTS.COMPARE.CREDITS_ANIMATOR', icon: '🎤', value: cd.fromAnimator },
				{ label: 'RESULTS.COMPARE.CREDITS_FIRST_QUESTION', icon: '❓', value: cd.fromFirstQuestion },
				{ label: 'RESULTS.COMPARE.CREDITS_SELF_SERVICE', icon: '🙋', value: cd.fromPlayerRequest },
				{ label: 'RESULTS.COMPARE.CREDITS_REFUSED', icon: '🚫', value: cd.refused }
			);
		}
		return rows;
	}

	/**
	 * How the table treated each other: one row per action the rules opened, counted from the
	 * events. An action offered but never played stays at zero, so an empty block means the
	 * rules closed the actions rather than the table ignoring them.
	 */
	private behaviourRows(rule: Rules, game: GameResults): MetricRow[] {
		const counts = new Map(game.actions.map((action) => [action.typeEvent, action.count]));
		const offered = (rule.actions ?? [])
			.filter((action) => action.enabled && this.ACTION_EVENTS[action.key])
			.map((action) => this.ACTION_EVENTS[action.key]);
		const types = offered.length ? offered : [...counts.keys()];
		return types.map((typeEvent) => ({
			label: `EVENTS.DB_EVENTS.${typeEvent}`,
			icon: this.ACTION_ICONS[typeEvent] ?? '•',
			value: counts.get(typeEvent) ?? 0,
		}));
	}

	/** Whether the table played any of the actions it was offered. */
	behavioursUsed(card: GameCard): boolean {
		return card.game.actions.some((action) => action.count > 0);
	}

	/** Start → end of an indicator, its whole run in one reading. */
	private range(first: number | undefined, last: number | undefined): string {
		if (last === undefined) return '—';
		return `${this.num(first ?? 0)} → ${this.num(last)}`;
	}

	/**
	 * Displays a number with at most two decimals, so float arithmetic noise never reaches the page.
	 * @returns an em dash when there is no number to show.
	 */
	num(value: number | undefined | null): string {
		if (value === undefined || value === null || !isFinite(value)) return '—';
		return String(Math.round(value * 100) / 100);
	}

	/** Runs every numeric cell of a metric list through the two-decimal display rule. */
	private tidy(rows: MetricRow[]): MetricRow[] {
		return rows.map((row) => (typeof row.value === 'number' ? { ...row, value: this.num(row.value) } : row));
	}

	/**
	 * Growth from start to end as a percentage.
	 * @returns undefined when there is nothing to divide by, which is why debt shows none.
	 */
	private growth(first: number | undefined, last: number | undefined): string | undefined {
		if (!first || last === undefined) return undefined;
		const pct = Math.round(((last - first) / first) * 100);
		return `${pct >= 0 ? '+' : ''}${pct} %`;
	}

	/**
	 * Turns the whole ranking into bars scaled against the same axis as the markers,
	 * so the écart type marker stays inside the plot even when it overshoots the best score.
	 * The poverty line sits at 60 % of the median score, the INSEE and Eurostat convention.
	 * @returns undefined when the game has no ranked avatar to chart.
	 */
	private scoreBoard(entries: PodiumEntry[]): ScoreBoard | undefined {
		if (entries.length === 0) return undefined;
		const scores = entries.map((e) => e.score);
		const average = scores.reduce((sum, s) => sum + s, 0) / scores.length;
		const variance = scores.reduce((sum, s) => sum + (s - average) ** 2, 0) / scores.length;
		const deviation = Math.sqrt(variance);
		const sorted = [...scores].sort((a, b) => a - b);
		const middle = Math.floor(sorted.length / 2);
		const median = sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
		const poverty = POVERTY_SHARE_OF_MEDIAN * median;
		const held = (e: PodiumEntry) => Math.max(0, e.coins) + Math.max(0, e.cardsValue);
		const scale = Math.max(1, ...entries.map((e) => Math.max(held(e), e.debt)), average + deviation);
		const round = (v: number) => Math.round(v * 100) / 100;
		const percent = (v: number) => (Math.max(0, v) / scale) * 100;
		return {
			bars: entries.map((entry) => ({
				entry,
				coinsPercent: percent(entry.coins),
				cardsPercent: percent(entry.cardsValue),
				debtLeftPercent: percent(held(entry) - entry.debt),
				debtPercent: percent(entry.debt),
			})),
			average: round(average),
			deviation: round(deviation),
			averagePercent: percent(average),
			deviationPercent: percent(average + deviation),
			poverty: round(poverty),
			povertyPercent: percent(poverty),
		};
	}

	/**
	 * Orders the players by score with their bars; deducting the debt still owed re-ranks them on
	 * what they would keep once the bank is paid back.
	 */
	private ranking(entries: PodiumEntry[], deductDebt: boolean): Ranking {
		const podium = !deductDebt
			? entries
			: entries
					.map((e) => ({ ...e, score: Math.round((e.score - e.debt) * 100) / 100 }))
					.sort((a, b) => b.score - a.score)
					.map((e, i) => ({ ...e, rank: i + 1 }));
		return { podium, board: this.scoreBoard(podium) };
	}

	/** The same June ranking counted in final DU: every figure divided by it, so the order never moves. */
	private inDuRanking(entries: PodiumEntry[], du: number): Ranking {
		return this.ranking(
			entries.map((e) => ({ ...e, coins: e.coins / du, cardsValue: e.cardsValue / du, score: e.score / du })),
			false
		);
	}

	/** The ranking a fiche currently shows: in DU or Ğ1, with or without the debt still owed taken off. */
	rankingOf(card: GameCard): Ranking {
		if (this.inDu.has(card.id) && card.duRanking) return card.duRanking;
		return this.debtDeducted.has(card.id) && card.netRanking ? card.netRanking : card.ranking;
	}

	/** Returns the i18n key of the currency a fiche's scores are counted in. */
	moneyOf(card: GameCard): string {
		if (!card.isJune) return 'CURRENCY.EURO';
		return this.inDu.has(card.id) ? 'CURRENCY.DU' : 'CURRENCY.JUNE';
	}

	/** Switches one June fiche's ranking between Ğ1 and final DU. */
	toggleDu(card: GameCard): void {
		if (this.inDu.has(card.id)) this.inDu.delete(card.id);
		else this.inDu.add(card.id);
	}

	/** Returns the i18n key of the sentence saying what the shown score counts, debt included or not. */
	scoreRuleOf(card: GameCard): string {
		if (card.isJune) return 'RESULTS.COMPARE.SCORE_RULE_JUNE';
		return this.debtDeducted.has(card.id) && card.netRanking
			? 'RESULTS.COMPARE.SCORE_RULE_NET'
			: 'RESULTS.COMPARE.SCORE_RULE_GROSS';
	}

	/** Switches one fiche between the plain score and the score once the debt still owed is paid back. */
	toggleDebt(card: GameCard): void {
		if (this.debtDeducted.has(card.id)) this.debtDeducted.delete(card.id);
		else this.debtDeducted.add(card.id);
	}

	toggleScoreBars(card: GameCard): void {
		if (this.scoreBars.has(card.id)) this.scoreBars.delete(card.id);
		else this.scoreBars.add(card.id);
	}

	/** Whether one titled section of one fiche is unfolded: what the user last chose, else the section's default. */
	isOpen(card: GameCard, section: FoldSection): boolean {
		return this.folds[`${card.id}-${section}`] ?? FOLD_DEFAULTS[section];
	}

	/** Folds or unfolds one titled section of one fiche. */
	toggleFold(card: GameCard, section: FoldSection): void {
		this.folds[`${card.id}-${section}`] = !this.isOpen(card, section);
	}

	/** Whether any section of a shown fiche is unfolded, which makes the fold-all button fold rather than unfold. */
	anyOpen(): boolean {
		return this.shown.some((card) => FOLD_SECTIONS.some((section) => this.isOpen(card, section)));
	}

	/** Folds every section of every fiche when one is open, otherwise unfolds them all, detailed figures and data health included. */
	toggleAll(): void {
		const open = !this.anyOpen();
		this.cards.forEach((card) => FOLD_SECTIONS.forEach((section) => (this.folds[`${card.id}-${section}`] = open)));
	}

	/**
	 * The wealth views one fiche can switch between, money type deciding the last one.
	 * Options are built here rather than from the template: a fresh options object per
	 * change-detection cycle would re-render every chart of every fiche.
	 */
	private chartsFor(game: GameResults, isJune: boolean): ChartBlock[] {
		const velocity = game.velocityAt(this.velocitySlice, this.velocityShape);
		const coinsIndicators: IndicatorSeries[] = [
			...game.indicators.filter((i) => i.chart === 'coins'),
			...(velocity.length ? [{ key: 'velocity', chart: 'coins' as const, axis: 'velocity' as const, points: velocity }] : []),
		];
		const cardsIndicators = game.indicators.filter((i) => i.chart === 'cards');
		const step = isJune ? false : ('before' as const);
		const blocks: ChartBlock[] = [
			{
				key: `${game.gameStateId}-combined`,
				label: this.i18n.instant('RESULTS.COMPARE.CHART_WEALTH'),
				data: { datasets: this.toLines(game.combined, step) },
				hasSecondaryAxis: false,
				options: {},
			},
			{
				key: `${game.gameStateId}-coins`,
				label: this.i18n.instant('RESULTS.COMPARE.CHART_MONEY'),
				data: { datasets: [...this.toLines(game.coins, step), ...this.toIndicatorLines(coinsIndicators)] },
				hasSecondaryAxis: coinsIndicators.some((i) => i.axis === 'secondary'),
				hasVelocityAxis: coinsIndicators.some((i) => i.axis === 'velocity'),
				logY: isJune,
				options: {},
			},
			{
				key: `${game.gameStateId}-cards`,
				label: this.i18n.instant('RESULTS.COMPARE.CHART_RESOURCES'),
				data: { datasets: [...this.toLines(game.cardsValue), ...this.toIndicatorLines(cardsIndicators)] },
				hasSecondaryAxis: cardsIndicators.some((i) => i.axis === 'secondary'),
				options: {},
			},
			{
				key: `${game.gameStateId}-third`,
				label: this.i18n.instant(isJune ? 'RESULTS.COMPARE.CHART_RELATIVE' : 'RESULTS.COMPARE.CHART_NET_WEALTH'),
				data: { datasets: this.toLines(game.third, step) },
				hasSecondaryAxis: false,
				options: {},
			},
		];
		blocks.forEach((block) => (block.options = this.lineOpts(block)));
		return blocks;
	}

	chartOf(card: GameCard): ChartBlock | undefined {
		return card.charts.find((block) => block.key === this.chartChoice[card.id]) ?? card.charts[0];
	}

	chooseChart(card: GameCard, block: ChartBlock): void {
		this.chartChoice[card.id] = block.key;
	}

	/** Draws, per game, the bubble chart of how the players felt and the one of how they saw the rest of the group. */
	private buildFeelings(): void {
		const translate = (key: string) => this.i18n.instant(key);
		const radius = (point: FeelingPoint) => Math.log(point.count * 2) * 6;
		const tooltip = (point: FeelingPoint) => this.i18n.instant('RESULTS.COMPARE.ANSWERS', { count: point.count });
		this.cards.forEach((card) => {
			const self = this.results.feelings(this.answers, card.id);
			const others = this.results.othersFeelings(this.answers, card.id);
			card.feelings = self.some((dim) => dim.points.length > 0) ? feelingsChartData(self, translate, radius) : undefined;
			card.feelingsOpts = feelingsChartOptions(self, translate, tooltip);
			card.othersFeelings = others.some((dim) => dim.points.length > 0) ? feelingsChartData(others, translate, radius) : undefined;
			card.othersFeelingsOpts = feelingsChartOptions(others, translate, tooltip);
		});
	}

	/** Re-reads the survey answers and redraws the feelings charts. */
	private reloadAnswers(): void {
		this.surveyService
			.getBySessionId(this.sessionId)
			.pipe(catchError(() => of([] as SurveyAnswer[])))
			.subscribe((answers) => {
				this.answers = answers ?? [];
				this.buildFeelings();
			});
	}

	private joinFeedbackRooms(): void {
		this.wsService.on(IO.SESSION.NEW_FEEDBACK, () => this.reloadAnswers());
		this.reconnectSub = this.wsService.reconnected$.subscribe(() => this.reloadAnswers());
		this.cards.forEach((card) => {
			const room = ROOMS.gameState(card.id);
			this.joinedRooms.push(room);
			this.wsService.joinRoom(room);
		});
	}

	/** One line per life ; `stepped` is off when the series already carries its own step vertices. */
	private toLines(series: LifeSeries[], stepped: 'before' | false = 'before'): ChartDataset<'line'>[] {
		return series
			.filter((s) => s.points.length > 0)
			.map((s) => ({
				label: s.life.ordinal > 1 ? `${s.life.name} (${s.life.ordinal})` : s.life.name,
				data: s.points.map((pt) => ({ x: pt.x as any, y: pt.y })),
				borderColor: s.life.color,
				backgroundColor: s.life.color,
				pointBackgroundColor: s.life.color,
				pointBorderColor: s.life.color,
				borderWidth: 2,
				borderDash: s.life.ordinal > 1 ? [4, 3] : undefined,
				pointRadius: 1,
				stepped,
				tension: 0,
				avatarIdx: s.life.avatarIdx,
			})) as ChartDataset<'line'>[];
	}

	private toIndicatorLines(indicators: IndicatorSeries[]): ChartDataset<'line'>[] {
		return indicators.map((indicator) => {
			const meta = this.INDICATOR_META[indicator.key] ?? { label: indicator.key, color: '#455a64', dash: true };
			return {
				label: this.i18n.instant(meta.label),
				data: indicator.points.map((pt: SeriesPoint) => ({ x: pt.x as any, y: pt.y })),
				borderColor: meta.color,
				backgroundColor: meta.color,
				borderDash: meta.dash ? [6, 4] : undefined,
				borderWidth: meta.width ?? 2,
				pointRadius: 0,
				stepped: 'before',
				tension: 0,
				yAxisID: { linear: 'y', secondary: 'y1', velocity: 'y2' }[indicator.axis],
				...(indicator.key === 'velocity' ? this.velocityInterpolation() : {}),
			} as ChartDataset<'line'>;
		});
	}

	/** Chart options for one block ; a log left axis keeps a libre-money mass readable as it grows. */
	private lineOpts(block: ChartBlock): ChartConfiguration<'line'>['options'] {
		const merged = !!this.mergedLives[block.key];
		const zoomable = !!this.zoomable[block.key];
		const fullRange = { min: 'original', max: 'original' } as const;
		return {
			responsive: true,
			maintainAspectRatio: false,
			animation: false,
			elements: { line: { tension: 0 } },
			plugins: {
				legend: {
					display: !!this.legends[block.key],
					labels: {
						boxWidth: 12,
						boxHeight: 4,
						filter: (item, data) => {
							const avatarIdx = (data.datasets[item.datasetIndex ?? 0] as LifeLine).avatarIdx;
							return !merged || avatarIdx === undefined || data.datasets.findIndex((d) => (d as LifeLine).avatarIdx === avatarIdx) === item.datasetIndex;
						},
						sort: (a, b, data) => {
							const playersLast = (index = 0) => (data.datasets[index] as { yAxisID?: string }).yAxisID ? 0 : 1;
							return playersLast(a.datasetIndex) - playersLast(b.datasetIndex) || (a.datasetIndex ?? 0) - (b.datasetIndex ?? 0);
						},
					},
					onClick: (_event, item, legend) => this.toggleLegendItem(legend.chart, item.datasetIndex ?? 0, merged),
				},
				tooltip: { callbacks: { label: (ctx) => `${ctx.dataset.label} : ${this.num(ctx.parsed.y)}` } },
				zoom: {
					limits: { x: fullRange, y: fullRange },
					pan: { enabled: zoomable, mode: 'xy' },
					zoom: { wheel: { enabled: zoomable, modifierKey: 'ctrl' }, pinch: { enabled: zoomable }, mode: 'xy' },
				},
			},
			scales: {
				x: {
					type: 'time',
					time: { unit: 'minute', displayFormats: { minute: 'HH:mm' } },
					ticks: { source: 'auto' },
				},
				y: block.logY
					? { type: 'logarithmic' as const, position: 'left' as const }
					: { min: 0, position: 'left' as const },
				...(block.hasSecondaryAxis
					? { y1: { min: 0, position: 'right' as const, grid: { drawOnChartArea: false } } }
					: {}),
				...(block.hasVelocityAxis
					? {
							y2: {
								min: 0,
								position: 'right' as const,
								grid: { drawOnChartArea: false },
								ticks: { color: this.INDICATOR_META['velocity'].color },
							},
						}
					: {}),
			},
		};
	}

	/** Flips the legend of one chart and rebuilds only that chart's options. */
	toggleLegend(block: ChartBlock): void {
		this.legends[block.key] = !this.legends[block.key];
		block.options = this.lineOpts(block);
	}

	/** Measures the velocity of money over slices of `seconds` in every fiche. */
	setVelocitySlice(seconds: number): void {
		this.velocitySlice = seconds;
		this.redrawVelocity();
	}

	/** Draws the velocity line of every fiche as sharp steps, rounded steps or one smooth curve. */
	setVelocityShape(shape: VelocityShape): void {
		this.velocityShape = shape;
		this.redrawVelocity();
	}

	/**
	 * Recomputes the velocity line of every fiche for the chosen period and shape. Only the line's points
	 * and interpolation are swapped, the dataset itself is kept, so whatever the user hid in the legend stays hidden.
	 */
	private redrawVelocity(): void {
		this.cards.forEach((card) => {
			const block = card.charts.find((b) => b.key === `${card.id}-coins`);
			const line = block?.data.datasets.find((d) => (d as { yAxisID?: string }).yAxisID === 'y2');
			if (!block || !line) return;
			Object.assign(line, {
				data: card.game.velocityAt(this.velocitySlice, this.velocityShape).map((pt) => ({ x: pt.x as any, y: pt.y })),
				...this.velocityInterpolation(),
			});
			block.data = { ...block.data };
		});
	}

	/** Sharp steps, or a monotone curve that bends between points without overshooting them. */
	private velocityInterpolation(): Pick<ChartDataset<'line'>, 'stepped' | 'cubicInterpolationMode'> {
		return this.velocityShape === 'steps'
			? { stepped: 'before', cubicInterpolationMode: 'default' }
			: { stepped: false, cubicInterpolationMode: 'monotone' };
	}

	/** Merges or splits each avatar's lives in one chart's legend, and rebuilds only that chart's options. */
	toggleMergedLives(block: ChartBlock): void {
		this.mergedLives[block.key] = !this.mergedLives[block.key];
		block.options = this.lineOpts(block);
	}

	/**
	 * Turns zooming on or off for one chart, which also resets it to the whole game when turned off.
	 * The chart is rebuilt because the zoom plugin only wires pinch and drag when a chart is created;
	 * each line keeps the visibility the user gave it in the legend.
	 */
	toggleZoom(block: ChartBlock, chart: BaseChartDirective): void {
		this.zoomable[block.key] = !this.zoomable[block.key];
		block.options = this.lineOpts(block);
		const instance = chart.chart;
		instance?.data.datasets.forEach((dataset, i) => (dataset.hidden = !instance.isDatasetVisible(i)));
		chart.options = block.options;
		chart.render();
	}

	/** Shows or hides the line of a legend entry ; with merged lives, every life of that avatar follows it. */
	private toggleLegendItem(chart: Chart, index: number, merged: boolean): void {
		const avatarOf = (i: number) => (chart.data.datasets[i] as LifeLine).avatarIdx;
		const avatarIdx = avatarOf(index);
		const visible = !chart.isDatasetVisible(index);
		chart.data.datasets.forEach((_dataset, i) => {
			if (i === index || (merged && avatarIdx !== undefined && avatarOf(i) === avatarIdx)) chart.setDatasetVisibility(i, visible);
		});
		chart.update();
	}

	/** Shows or hides every dataset of the given chart. */
	setAllDatasetsVisible(chart: BaseChartDirective, visible: boolean): void {
		const instance = chart.chart;
		if (!instance) return;
		instance.data.datasets.forEach((_dataset, index) => instance.setDatasetVisibility(index, visible));
		instance.update();
	}

	medalOf(rank: number): string {
		return ['🥇', '🥈', '🥉'][rank - 1] ?? '';
	}

	/** Returns the global metal background class for a podium rank, empty past third place. */
	metalOf(rank: number): string {
		return ['gold-metal', 'silver-metal', 'bronze-metal'][rank - 1] ?? '';
	}

	timeOf(iso: string): string {
		const d = new Date(iso);
		return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
	}
}
