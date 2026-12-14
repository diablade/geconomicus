import { Injectable } from '@angular/core';
import { GAME_TYPE, CREDIT_ORIGIN, CREDIT_QUESTION_ANSWER, DB_EVENTS, LK_KEYS, PLAYER_STATUS, isDeathEvent } from '@geco/shared';
import { GecoEventV2, PlayersLk, playersLkOf, lkNumberOf } from '../models/geco-event';
import { Credit, GameState, PlayerState } from '../models/gameState';
import { Avatar } from '../models/avatar';
import { SurveyAnswer } from './api/survey.service';
import { Feelings, GroupFeelings } from '../models/feedback';

export interface AvatarRef {
	avatarIdx: number;
	name: string;
	color: string;
	/** SVG markup injected by <avatar> ; empty means the component falls back to its '?' placeholder */
	image: string;
	/** left unprefixed, the way <avatar> expects it for the border colour */
	hairColor: string;
}

export interface LifeRef {
	idx: number;
	avatarIdx: number;
	name: string;
	color: string;
	ordinal: number;
	status: string;
	/** the game this life was lived in — idx alone repeats across the two games of a session */
	gameStateId: string;
}

export interface SeriesPoint {
	x: string;
	y: number;
}

export interface LifeSeries {
	life: LifeRef;
	points: SeriesPoint[];
}

export type IndicatorChart = 'coins' | 'cards';
export type IndicatorAxis = 'linear' | 'secondary' | 'velocity';
export type VelocityShape = 'steps' | 'rounded' | 'smooth';

export interface IndicatorSeries {
	key: string;
	chart: IndicatorChart;
	axis: IndicatorAxis;
	points: SeriesPoint[];
}

export interface HealthRow {
	key: string;
	/** i18n key ; the component pipes it with labelParams so a language switch redraws it */
	label: string;
	labelParams?: Record<string, string | number>;
	agrees: boolean;
	authoritative: number | null;
	sampled: number | null;
}

export interface DivergenceRow {
	at: string;
	typeEvent: string;
	key: string;
	declared: number;
	derived: number;
	delta: number;
	touched: number[];
}

export interface DataHealth {
	rows: HealthRow[];
	divergences: DivergenceRow[];
}

export interface FeelingPoint {
	x: number;
	y: number;
	count: number;
}

export interface FeelingDimension {
	key: keyof SurveyAnswer;
	/** i18n keys of the two poles, translated by whoever draws the axis */
	negative: string;
	positive: string;
	index: number;
	points: FeelingPoint[];
}

/** Avatar hair colours are stored without their leading '#' (avatar-settings strips it), so give it back. */
const avatarColor = (hairColor: string | undefined): string => {
	const hex = String(hairColor ?? '').replace(/^#/, '');
	return /^[0-9a-f]{3}([0-9a-f]{3})?$/i.test(hex) ? `#${hex}` : '#888888';
};

export interface FeelingDim {
	key: keyof Feelings;
	negative: string;
	positive: string;
	ask: string;
	askGroup?: string;
}

/** The ten survey questions, in the order they are asked (front/src/app/survey), each with the sentence that frames it and, but for poor/rich, the one that asks it about the rest of the group. */
export const FEELING_DIMS: FeelingDim[] = [
	{ key: 'depressedHappy', negative: 'SURVEY.DEPRESSED', positive: 'SURVEY.HAPPY', ask: 'SURVEY.ASK.DEPRESSED_HAPPY', askGroup: 'SURVEY.ASK_GROUP.DEPRESSED_HAPPY' },
	{ key: 'insatisfiedAccomplished', negative: 'SURVEY.INSATISFIED', positive: 'SURVEY.ACCOMPLISHED', ask: 'SURVEY.ASK.INSATISFIED_ACCOMPLISHED', askGroup: 'SURVEY.ASK_GROUP.INSATISFIED_ACCOMPLISHED' },
	{ key: 'poorRich', negative: 'SURVEY.POOR', positive: 'SURVEY.RICH', ask: 'SURVEY.ASK.POOR_RICH' },
	{ key: 'anxiousConfident', negative: 'SURVEY.ANXIOUS', positive: 'SURVEY.CONFIDENT', ask: 'SURVEY.ASK.ANXIOUS_CONFIDENT', askGroup: 'SURVEY.ASK_GROUP.ANXIOUS_CONFIDENT' },
	{ key: 'agressiveAvenant', negative: 'SURVEY.AGGRESSIVE', positive: 'SURVEY.PLEASANT', ask: 'SURVEY.ASK.AGGRESSIVE_PLEASANT', askGroup: 'SURVEY.ASK_GROUP.AGGRESSIVE_PLEASANT' },
	{ key: 'greedyGenerous', negative: 'SURVEY.GREEDY', positive: 'SURVEY.GENEROUS', ask: 'SURVEY.ASK.GREEDY_GENEROUS', askGroup: 'SURVEY.ASK_GROUP.GREEDY_GENEROUS' },
	{ key: 'irritableTolerant', negative: 'SURVEY.IRRITABLE', positive: 'SURVEY.TOLERANT', ask: 'SURVEY.ASK.IRRITABLE_TOLERANT', askGroup: 'SURVEY.ASK_GROUP.IRRITABLE_TOLERANT' },
	{ key: 'individualCollective', negative: 'SURVEY.INDIVIDUAL', positive: 'SURVEY.COLLECTIVE', ask: 'SURVEY.ASK.INDIVIDUAL_COLLECTIVE', askGroup: 'SURVEY.ASK_GROUP.INDIVIDUAL_COLLECTIVE' },
	{ key: 'competitiveCooperative', negative: 'SURVEY.COMPETITIVE', positive: 'SURVEY.COOPERATIVE', ask: 'SURVEY.ASK.COMPETITIVE_COOPERATIVE', askGroup: 'SURVEY.ASK_GROUP.COMPETITIVE_COOPERATIVE' },
	{ key: 'dependantAutonomous', negative: 'SURVEY.DEPENDENT', positive: 'SURVEY.AUTONOMOUS', ask: 'SURVEY.ASK.DEPENDENT_AUTONOMOUS', askGroup: 'SURVEY.ASK_GROUP.DEPENDENT_AUTONOMOUS' },
];

export const GROUP_DIMS = FEELING_DIMS.filter(
	(dim): dim is FeelingDim & { key: keyof GroupFeelings; askGroup: string } => !!dim.askGroup
);

export interface PodiumEntry {
	avatar: AvatarRef;
	coins: number;
	cardsValue: number;
	score: number;
	rank: number;
	credits: number;
	debt: number;
}

export interface ActionUsage {
	typeEvent: string;
	good: boolean;
	count: number;
}

export interface CreditDecisions {
	acceptSingle: number;
	acceptDouble: number;
	decline: number;
	noAnswer: number;
	fromAnimator: number;
	fromFirstQuestion: number;
	fromPlayerRequest: number;
	refused: number;
}

export interface GameSynthesis {
	avatars: number;
	lives: number;
	deaths: number;
	rebirths: number;
	transactions: number;
	productions: number;
	totalExchangedValue: number;
	velocity: number;
	durationMin: number;
	massFirst: number;
	finalMassMonetary: number;
	goodsFirst: number;
	averageMoney: number;
	ghostMoney: number;
	ghostCards: number;
	goodsInPlay: number;
	goodsCountFirst: number;
	/** every card still on the table, the dead's hands included, so start and end compare like for like */
	goodsCount: number;
	creditsTaken?: number;
	interestPaid?: number;
	seizures?: number;
	bankMoneyLost?: number;
	bankMoneyDestroyed?: number;
	bankGoodsEarned?: number;
	debtFirst?: number;
	totalDebt?: number;
	creditDecisions?: CreditDecisions;
	duFirst?: number;
	duFinal?: number;
	duCount?: number;
	ghostMoneyInDu?: number;
}

export interface GameResults {
	gameStateId: string;
	typeMoney: string;
	isJune: boolean;
	lives: LifeRef[];
	coins: LifeSeries[];
	cardsValue: LifeSeries[];
	combined: LifeSeries[];
	third: LifeSeries[];
	indicators: IndicatorSeries[];
	velocityAt: (sliceSec: number, shape?: VelocityShape) => SeriesPoint[];
	synthesis: GameSynthesis;
	actions: ActionUsage[];
	podium: PodiumEntry[];
	mostActive: { avatar: AvatarRef; count: number } | null;
	health: DataHealth;
}

const GOOD_ACTIONS = new Set<string>([DB_EVENTS.ACTION_GIVE, DB_EVENTS.ACTION_ASSOCIATION, DB_EVENTS.ACTION_ONG]);

const cardsValueOf = (playerState: PlayerState): number =>
	(playerState.cards ?? []).reduce((sum: number, card: any) => sum + (card?.price ?? 0), 0);

/** What a credit still owes the bank: principal plus interest until it is settled, seized or cancelled. */
const owedOf = (credit: Credit): number =>
	credit.status !== 'done' && credit.status !== 'canceled' ? (credit.amount ?? 0) + (credit.interest ?? 0) : 0;

@Injectable({ providedIn: 'root' })
export class SessionResultsService {
	/**
	 * @param handSize rules.distribInitCards — the opening hand, the only source for how many
	 * cards were on the table at start, since the event snapshots carry values and never counts.
	 */
	compute(gameState: GameState, events: GecoEventV2[], avatars: Avatar[], handSize = 0): GameResults {
		const gameStateId = String(gameState._id);
		const isJune = gameState.typeMoney === GAME_TYPE.JUNE;
		const stream = events
			.filter((e) => e.gameStateId === gameStateId)
			.sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());

		const avatarByIdx = new Map<number, AvatarRef>(
			(avatars ?? []).map((a) => [
				Number(a.idx),
				{
					avatarIdx: Number(a.idx),
					name: a.name,
					color: avatarColor(a.hairColor),
					image: a.image ?? '',
					hairColor: String(a.hairColor ?? ''),
				},
			])
		);
		const lives = this.buildLives(gameState, avatarByIdx);
		const lifeByIdx = new Map<number, LifeRef>(lives.map((l) => [l.idx, l]));

		const coinsPts = new Map<number, SeriesPoint[]>(lives.map((l) => [l.idx, []]));
		const cardsPts = new Map<number, SeriesPoint[]>(lives.map((l) => [l.idx, []]));
		const debtPts = new Map<number, SeriesPoint[]>(lives.map((l) => [l.idx, []]));

		const declared = new Map<string, SeriesPoint[]>();
		const pushDeclared = (key: string, at: string, y: number) => {
			if (!declared.has(key)) declared.set(key, []);
			declared.get(key)!.push({ x: at, y });
		};

		const heldCoins = new Map<number, number>();
		const heldCards = new Map<number, number>();
		const heldDebt = new Map<number, number>();
		const deadLives = new Set<number>();

		const ghostMoneyPts: SeriesPoint[] = [];
		const ghostCardsPts: SeriesPoint[] = [];
		const goodsInPlayPts: SeriesPoint[] = [];
		const totalDebtPts: SeriesPoint[] = [];
		const divergences: DivergenceRow[] = [];

		const tally = {
			transactions: 0,
			productions: 0,
			totalExchangedValue: 0,
			deaths: 0,
			rebirths: 0,
			creditsTaken: 0,
			seizures: 0,
			refused: 0,
		};
		const firstQ = { acceptSingle: 0, acceptDouble: 0, decline: 0, noAnswer: 0 };
		const origin = { animator: 0, firstQuestion: 0, playerRequest: 0 };
		const actionCounts = new Map<string, number>();
		const activityByAvatar = new Map<number, number>();
		const duTimestamps = new Set<string>();

		const startAt = this.playStartAt(gameState, stream);
		const startMs = new Date(startAt).getTime();

		stream.forEach((ev) => {
			const payload = (ev.payload ?? {}) as Record<string, any>;
			this.tallyEvent(ev, payload, tally, firstQ, origin, actionCounts, activityByAvatar, lifeByIdx, duTimestamps);
			if (isDeathEvent(ev.typeEvent)) {
				const died = Number(ev.receiver);
				if (lifeByIdx.has(died)) deadLives.add(died);
			}

			const playersLk: PlayersLk = playersLkOf(payload);
			const touched: number[] = [];
			for (const [rawIdx, snapshot] of Object.entries(playersLk)) {
				const idx = Number(rawIdx);
				if (!lifeByIdx.has(idx)) continue;
				touched.push(idx);
				heldCoins.set(idx, snapshot.coins);
				heldCards.set(idx, snapshot.cardsValue);
				if (snapshot.debt !== undefined) heldDebt.set(idx, snapshot.debt);
				coinsPts.get(idx)!.push({ x: ev.at, y: snapshot.coins });
				cardsPts.get(idx)!.push({ x: ev.at, y: snapshot.cardsValue });
				if (snapshot.debt !== undefined) debtPts.get(idx)!.push({ x: ev.at, y: snapshot.debt });
			}

			for (const key of Object.values(LK_KEYS)) {
				if (key === LK_KEYS.PLAYERS) continue;
				const value = lkNumberOf(payload, key);
				if (value !== undefined) pushDeclared(key, ev.at, value);
			}

			if (touched.length === 0) return;

			const sums = this.sumHeld(lives, heldCoins, heldCards, heldDebt, deadLives);
			ghostMoneyPts.push({ x: ev.at, y: sums.ghostCoins });
			ghostCardsPts.push({ x: ev.at, y: sums.ghostCards });
			goodsInPlayPts.push({ x: ev.at, y: sums.goodsInPlay });
			if (!isJune) totalDebtPts.push({ x: ev.at, y: sums.debt });

			const declaredMass = lkNumberOf(payload, LK_KEYS.MASS_MONETARY);
			if (declaredMass === undefined || new Date(ev.at).getTime() < startMs) return;

			const delta = this.round2(sums.coins - declaredMass);
			if (delta !== 0) {
				divergences.push({
					at: ev.at,
					typeEvent: ev.typeEvent,
					key: LK_KEYS.MASS_MONETARY,
					declared: this.round2(declaredMass),
					derived: sums.coins,
					delta,
					touched: [...touched],
				});
			}
		});

		const endAt = this.gameEndAt(gameState, stream);
		const endMs = new Date(endAt).getTime();
		const massSeries = declared.get(LK_KEYS.MASS_MONETARY) ?? [];
		lives.forEach((life) => {
			const state = gameState.playersStates.find((p) => Number(p.idx) === life.idx);
			if (!state) return;
			this.closeSeries(coinsPts.get(life.idx)!, endAt, state.coins ?? 0);
			this.closeSeries(cardsPts.get(life.idx)!, endAt, cardsValueOf(state));
		});

		const duSeries = declared.get(LK_KEYS.DU) ?? [];
		const coinsSeries = lives.map((life) => ({ life, points: coinsPts.get(life.idx)! }));
		const cardsSeries = lives.map((life) => ({ life, points: cardsPts.get(life.idx)! }));
		const debtSeries = lives.map((life) => ({ life, points: debtPts.get(life.idx)! }));

		const issuanceAt = new Set(duSeries.map((p) => p.x));
		const shaped = (series: LifeSeries[]): LifeSeries[] =>
			isJune ? series.map((s) => ({ life: s.life, points: this.duStepped(s.points, issuanceAt) })) : series;

		return {
			gameStateId,
			typeMoney: gameState.typeMoney,
			isJune,
			lives,
			coins: shaped(coinsSeries),
			cardsValue: cardsSeries,
			combined: shaped(this.wealthSeries(coinsSeries, cardsSeries, [], isJune ? duSeries : [])),
			third: isJune
				? this.relativeSeries(coinsSeries, duSeries)
				: this.wealthSeries(coinsSeries, cardsSeries, debtSeries),
			indicators: this.buildIndicators(declared, isJune, {
				ghostMoney: ghostMoneyPts,
				ghostCards: ghostCardsPts,
				goodsInPlay: goodsInPlayPts,
				totalDebt: totalDebtPts,
			}),
			velocityAt: (sliceSec: number, shape: VelocityShape = 'steps') =>
				this.shapeSteps(this.velocityPerMinute(stream, massSeries, startMs, endMs, sliceSec * 1000), shape),
			synthesis: this.buildSynthesis(gameState, lives, isJune, tally, firstQ, origin, {
				duCount: duTimestamps.size,
				duFirst: this.stepValueAt(duSeries, startAt) ?? 0,
				debtFirst: this.stepValueAt(totalDebtPts, startAt) ?? 0,
				massFirst: this.stepValueAt(massSeries, startAt) ?? 0,
				goodsFirst: this.stepValueAt(goodsInPlayPts, startAt) ?? 0,
				averageMass: this.averageMass(massSeries, startMs, endMs),
				handSize,
				durationMin: this.durationMin(gameState, endAt),
			}),
			actions: [...actionCounts.entries()].map(([typeEvent, count]) => ({
				typeEvent,
				count,
				good: GOOD_ACTIONS.has(typeEvent),
			})),
			podium: this.buildPodium(gameState, avatarByIdx, isJune),
			mostActive: this.buildMostActive(activityByAvatar, avatarByIdx),
			health: {
				rows: this.buildHealthRows(gameState, lives, declared, heldCoins, heldCards, isJune),
				divergences,
			},
		};
	}

	/**
	 * Distribution of the survey answers, one entry per feeling dimension, in the
	 * order the survey asks them: each value (-3..3) keeps its count so the chart
	 * can size a bubble per (dimension, value). A question left blank is stored as 0
	 * and counts as a neutral answer.
	 */
	feelings(answers: SurveyAnswer[], gameStateId: string): FeelingDimension[] {
		const rows = answers.filter((a) => a.gameStateId === gameStateId);
		return FEELING_DIMS.map((dim, index) => ({ ...dim, index, points: this.countPoints(rows.map((row) => row[dim.key]), index) }));
	}

	/** The same distribution for how the players saw the rest of the group, on the nine questions asked about it; an answer sent before those questions existed has none. */
	othersFeelings(answers: SurveyAnswer[], gameStateId: string): FeelingDimension[] {
		const rows = answers.filter((a) => a.gameStateId === gameStateId);
		return GROUP_DIMS.map((dim, index) => ({ ...dim, index, points: this.countPoints(rows.map((row) => row.others?.[dim.key]), index) }));
	}

	/** One point per distinct answered value on a dimension, with how many gave it. */
	private countPoints(values: unknown[], index: number): FeelingPoint[] {
		const counts = new Map<number, number>();
		values.forEach((raw) => {
			const value = Number(raw);
			if (raw === undefined || raw === null || !Number.isFinite(value)) return;
			counts.set(value, (counts.get(value) ?? 0) + 1);
		});
		return [...counts.entries()].sort((a, b) => a[0] - b[0]).map(([value, count]) => ({ x: index, y: value, count }));
	}

	private buildLives(gameState: GameState, avatarByIdx: Map<number, AvatarRef>): LifeRef[] {
		const ordinals = new Map<number, number>();
		return [...(gameState.playersStates ?? [])]
			.sort((a, b) => Number(a.idx) - Number(b.idx))
			.map((state) => {
				const avatarIdx = Number(state.avatarIdx);
				const ordinal = (ordinals.get(avatarIdx) ?? 0) + 1;
				ordinals.set(avatarIdx, ordinal);
				const avatar = avatarByIdx.get(avatarIdx);
				return {
					idx: Number(state.idx),
					avatarIdx,
					name: avatar ? avatar.name : `#${avatarIdx}`,
					color: avatar ? avatar.color : '#888888',
					ordinal,
					status: String(state.status ?? ''),
					gameStateId: String(gameState._id),
				};
			});
	}

	private tallyEvent(
		ev: GecoEventV2,
		payload: Record<string, any>,
		tally: any,
		firstQ: any,
		origin: any,
		actionCounts: Map<string, number>,
		activityByAvatar: Map<number, number>,
		lifeByIdx: Map<number, LifeRef>,
		duTimestamps: Set<string>
	): void {
		if (isDeathEvent(ev.typeEvent)) tally.deaths++;
		if (ev.typeEvent === DB_EVENTS.PLAYER_BIRTH) tally.rebirths++;
		if (ev.typeEvent === DB_EVENTS.CREDIT_SEIZURE || ev.typeEvent === DB_EVENTS.PLAYER_DIED_WITH_SEIZURE) {
			tally.seizures++;
		}
		if (ev.typeEvent === DB_EVENTS.DISTRIB_DU) duTimestamps.add(ev.at);

		if (ev.typeEvent === DB_EVENTS.TRANSACTION) {
			tally.transactions++;
			tally.totalExchangedValue += payload['cost'] ?? 0;
		}
		if (ev.typeEvent === DB_EVENTS.PRODUCTION) tally.productions++;
		if (ev.typeEvent === DB_EVENTS.CREDIT_NEW) {
			tally.creditsTaken++;
			const o = payload['origin'];
			if (o === CREDIT_ORIGIN.FIRST_QUESTION) origin.firstQuestion++;
			else if (o === CREDIT_ORIGIN.PLAYER_REQUEST) origin.playerRequest++;
			else origin.animator++;
		}
		if (ev.typeEvent === DB_EVENTS.CREDIT_REFUSED) tally.refused++;
		if (ev.typeEvent === DB_EVENTS.CREDIT_QUESTION_ANSWERED) {
			const answer = payload['answer'] ?? payload['firstCreditAnswer'];
			if (answer === CREDIT_QUESTION_ANSWER.ACCEPT_SINGLE) firstQ.acceptSingle++;
			else if (answer === CREDIT_QUESTION_ANSWER.ACCEPT_DOUBLE) firstQ.acceptDouble++;
			else if (answer === CREDIT_QUESTION_ANSWER.DECLINE) firstQ.decline++;
			else firstQ.noAnswer++;
		}
		if (ev.typeEvent.startsWith('action-')) {
			actionCounts.set(ev.typeEvent, (actionCounts.get(ev.typeEvent) ?? 0) + 1);
		}

		const emitter = Number(ev.emitter);
		const receiver = Number(ev.receiver);
		if (Number.isInteger(emitter) && Number.isInteger(receiver) && lifeByIdx.has(emitter) && lifeByIdx.has(receiver)) {
			const avatarIdx = lifeByIdx.get(emitter)!.avatarIdx;
			activityByAvatar.set(avatarIdx, (activityByAvatar.get(avatarIdx) ?? 0) + 1);
		}
	}

	private sumHeld(
		lives: LifeRef[],
		heldCoins: Map<number, number>,
		heldCards: Map<number, number>,
		heldDebt: Map<number, number>,
		deadLives: Set<number>
	): { coins: number; ghostCoins: number; ghostCards: number; goodsInPlay: number; debt: number } {
		let coins = 0;
		let ghostCoins = 0;
		let ghostCards = 0;
		let goodsInPlay = 0;
		let debt = 0;
		for (const life of lives) {
			const c = heldCoins.get(life.idx);
			const v = heldCards.get(life.idx);
			const d = heldDebt.get(life.idx);
			const wasDead = deadLives.has(life.idx);
			if (c !== undefined) {
				coins += c;
				if (wasDead) ghostCoins += c;
			}
			if (v !== undefined) {
				if (wasDead) ghostCards += v;
				else goodsInPlay += v;
			}
			if (d !== undefined) debt += d;
		}
		return {
			coins: this.round2(coins),
			ghostCoins: this.round2(ghostCoins),
			ghostCards: this.round2(ghostCards),
			goodsInPlay: this.round2(goodsInPlay),
			debt: this.round2(debt),
		};
	}

	private buildIndicators(
		declared: Map<string, SeriesPoint[]>,
		isJune: boolean,
		derived: {
			ghostMoney: SeriesPoint[];
			ghostCards: SeriesPoint[];
			goodsInPlay: SeriesPoint[];
			totalDebt: SeriesPoint[];
		}
	): IndicatorSeries[] {
		const out: IndicatorSeries[] = [];
		const add = (key: string, chart: IndicatorChart, axis: IndicatorAxis, points: SeriesPoint[]) => {
			if (points.length) out.push({ key, chart, axis, points });
		};

		add(LK_KEYS.MASS_MONETARY, 'coins', 'linear', declared.get(LK_KEYS.MASS_MONETARY) ?? []);
		add('ghostMoney', 'coins', 'linear', derived.ghostMoney);
		add('goodsInPlay', 'cards', 'linear', derived.goodsInPlay);
		add('ghostCards', 'cards', 'linear', derived.ghostCards);

		if (isJune) {
			add(LK_KEYS.DU, 'coins', 'secondary', declared.get(LK_KEYS.DU) ?? []);
		} else {
			add('totalDebt', 'coins', 'linear', derived.totalDebt);
			add(LK_KEYS.BANK_INTEREST_EARNED, 'coins', 'linear', declared.get(LK_KEYS.BANK_INTEREST_EARNED) ?? []);
			add(LK_KEYS.BANK_MONEY_LOST, 'coins', 'linear', declared.get(LK_KEYS.BANK_MONEY_LOST) ?? []);
			add(LK_KEYS.BANK_MONEY_DESTROYED, 'coins', 'linear', declared.get(LK_KEYS.BANK_MONEY_DESTROYED) ?? []);
			add(LK_KEYS.BANK_GOODS_EARNED, 'cards', 'linear', declared.get(LK_KEYS.BANK_GOODS_EARNED) ?? []);
		}
		return out;
	}

	/**
	 * Rewrites one life's vertices so a DU issuance ramps into its new value while every other
	 * event holds the previous value up to its own timestamp — the jump lands on the event that
	 * caused it, and the issuance keeps a clean slope.
	 *
	 * An event that moved nothing is dropped rather than plotted: a death fires on the same beat
	 * as an issuance, and keeping its flat vertex squeezed the ramp that follows into a cliff.
	 * Issuance vertices are never dropped — they are what gives the ramp its width — and neither
	 * is the closing vertex, which carries a dead life's line flat to the end of the game.
	 */
	private duStepped(points: SeriesPoint[], duAt: Set<string>): SeriesPoint[] {
		const shaped: SeriesPoint[] = [];
		points.forEach((point, i) => {
			const previous = shaped[shaped.length - 1];
			if (previous && !duAt.has(point.x)) {
				if (previous.y === point.y && i < points.length - 1) return;
				if (previous.y !== point.y) shaped.push({ x: point.x, y: previous.y });
			}
			shaped.push(point);
		});
		return shaped;
	}

	/** Coins expressed in DU, shaped so the devaluation at each issuance reads as a slope. */
	private relativeSeries(coins: LifeSeries[], du: SeriesPoint[]): LifeSeries[] {
		if (!du.length) return [];
		const duAt = new Set(du.map((p) => p.x));
		return coins.map((series) => {
			const points: SeriesPoint[] = [];
			for (const x of this.mergeTimestamps(series.points, du)) {
				const value = this.stepValueAt(series.points, x);
				const duValue = this.stepValueAt(du, x);
				if (value === undefined || !duValue) continue;
				points.push({ x, y: this.round2(value / duValue) });
			}
			return { life: series.life, points: this.duStepped(points, duAt) };
		});
	}

	/**
	 * Coins + cards − debt per life; pass an empty debt list for the gross wealth curve.
	 * @param du the June DU curve: cards are priced in DU, so each is converted at the DU of its moment.
	 */
	private wealthSeries(coins: LifeSeries[], cards: LifeSeries[], debt: LifeSeries[], du: SeriesPoint[] = []): LifeSeries[] {
		return coins.map((series, i) => {
			const cardPoints = cards[i]?.points ?? [];
			const debtPoints = debt[i]?.points ?? [];
			const vertices = this.mergeTimestamps(series.points, cardPoints, debtPoints, du);
			const points = vertices
				.map((x) => {
					const c = this.stepValueAt(series.points, x);
					if (c === undefined) return null;
					const cardWorth = du.length ? (this.stepValueAt(du, x) ?? du[0].y) : 1;
					const v = (this.stepValueAt(cardPoints, x) ?? 0) * cardWorth;
					const d = this.stepValueAt(debtPoints, x) ?? 0;
					return { x, y: this.round2(c + v - d) };
				})
				.filter((p): p is SeriesPoint => p !== null);
			return { life: series.life, points };
		});
	}

	private buildSynthesis(
		gameState: GameState,
		lives: LifeRef[],
		isJune: boolean,
		tally: any,
		firstQ: any,
		origin: any,
		curves: {
			duCount: number;
			duFirst: number;
			debtFirst: number;
			massFirst: number;
			goodsFirst: number;
			averageMass: number;
			handSize: number;
			durationMin: number;
		}
	): GameSynthesis {
		const states = gameState.playersStates ?? [];
		const aliveCount = states.filter((p) => p.status !== PLAYER_STATUS.DEAD).length;
		const ghostMoney = states
			.filter((p) => p.status === PLAYER_STATUS.DEAD)
			.reduce((sum, p) => sum + (p.coins ?? 0), 0);
		const ghostCards = states
			.filter((p) => p.status === PLAYER_STATUS.DEAD)
			.reduce((sum, p) => sum + cardsValueOf(p), 0);
		const goodsInPlay = states
			.filter((p) => p.status !== PLAYER_STATUS.DEAD)
			.reduce((sum, p) => sum + cardsValueOf(p), 0);
		const goodsCount = states.reduce((sum, p) => sum + (p.cards ?? []).length, 0);
		const avatars = new Set(lives.map((l) => l.avatarIdx));

		const base: GameSynthesis = {
			avatars: avatars.size,
			lives: lives.length,
			deaths: tally.deaths,
			rebirths: tally.rebirths,
			transactions: tally.transactions,
			productions: tally.productions,
			totalExchangedValue: this.round2(tally.totalExchangedValue),
			velocity: curves.averageMass ? this.round2(tally.totalExchangedValue / curves.averageMass) : 0,
			durationMin: curves.durationMin,
			massFirst: this.round2(curves.massFirst),
			finalMassMonetary: gameState.currentMassMonetary ?? 0,
			goodsFirst: this.round2(curves.goodsFirst),
			averageMoney: aliveCount ? this.round2((gameState.currentMassMonetary ?? 0) / aliveCount) : 0,
			ghostMoney: this.round2(ghostMoney),
			ghostCards: this.round2(ghostCards),
			goodsInPlay: this.round2(goodsInPlay),
			goodsCountFirst: avatars.size * curves.handSize,
			goodsCount,
		};

		if (isJune) {
			const duFinal = gameState.currentDU ?? 0;
			return {
				...base,
				duFirst: this.round2(curves.duFirst),
				duFinal,
				duCount: curves.duCount,
				ghostMoneyInDu: duFinal ? this.round2(ghostMoney / duFinal) : 0,
			};
		}

		const totalDebt = (gameState.credits ?? []).reduce((sum, c) => sum + owedOf(c), 0);

		return {
			...base,
			creditsTaken: tally.creditsTaken,
			interestPaid: gameState.bankInterestEarned ?? 0,
			seizures: tally.seizures,
			bankMoneyLost: gameState.bankMoneyLost ?? 0,
			bankMoneyDestroyed: gameState.bankMoneyDestroyed ?? 0,
			bankGoodsEarned: gameState.bankGoodsEarned ?? 0,
			debtFirst: this.round2(curves.debtFirst),
			totalDebt: this.round2(totalDebt),
			creditDecisions: {
				acceptSingle: firstQ.acceptSingle,
				acceptDouble: firstQ.acceptDouble,
				decline: firstQ.decline,
				noAnswer: firstQ.noAnswer,
				fromAnimator: origin.animator,
				fromFirstQuestion: origin.firstQuestion,
				fromPlayerRequest: origin.playerRequest,
				refused: tally.refused,
			},
		};
	}

	/**
	 * Ranks avatars by coins plus cards, every life summed, with their credits and the debt still owed.
	 * A June card is priced in DU, so it is converted at the final DU to add up with coins in Ğ1.
	 */
	private buildPodium(gameState: GameState, avatarByIdx: Map<number, AvatarRef>, isJune: boolean): PodiumEntry[] {
		const cardWorth = isJune ? gameState.currentDU || 1 : 1;
		const byAvatar = new Map<number, { coins: number; cardsValue: number; credits: number; debt: number }>();
		const avatarOfLife = new Map<number, number>();
		for (const state of gameState.playersStates ?? []) {
			const avatarIdx = Number(state.avatarIdx);
			avatarOfLife.set(Number(state.idx), avatarIdx);
			const acc = byAvatar.get(avatarIdx) ?? { coins: 0, cardsValue: 0, credits: 0, debt: 0 };
			acc.coins += state.coins ?? 0;
			acc.cardsValue += cardsValueOf(state) * cardWorth;
			byAvatar.set(avatarIdx, acc);
		}
		for (const credit of gameState.credits ?? []) {
			const acc = byAvatar.get(avatarOfLife.get(Number(credit.playerStateIdx)) ?? -1);
			if (!acc) continue;
			acc.credits++;
			acc.debt += owedOf(credit);
		}
		return [...byAvatar.entries()]
			.map(([avatarIdx, acc]) => ({
				avatar: avatarByIdx.get(avatarIdx) ?? {
					avatarIdx,
					name: `#${avatarIdx}`,
					color: '#888888',
					image: '',
					hairColor: '',
				},
				coins: this.round2(acc.coins),
				cardsValue: this.round2(acc.cardsValue),
				score: this.round2(acc.coins + acc.cardsValue),
				credits: acc.credits,
				debt: this.round2(acc.debt),
			}))
			.sort((a, b) => b.score - a.score)
			.map((entry, i) => ({ ...entry, rank: i + 1 }));
	}

	private buildMostActive(
		activityByAvatar: Map<number, number>,
		avatarByIdx: Map<number, AvatarRef>
	): { avatar: AvatarRef; count: number } | null {
		const top = [...activityByAvatar.entries()].sort((a, b) => b[1] - a[1])[0];
		if (!top) return null;
		const avatar = avatarByIdx.get(top[0]);
		return avatar ? { avatar, count: top[1] } : null;
	}

	private buildHealthRows(
		gameState: GameState,
		lives: LifeRef[],
		declared: Map<string, SeriesPoint[]>,
		heldCoins: Map<number, number>,
		heldCards: Map<number, number>,
		isJune: boolean
	): HealthRow[] {
		const rows: HealthRow[] = [];
		const record = (
			key: string,
			label: string,
			authoritative: number,
			sampled: number | null,
			labelParams?: Record<string, string | number>
		) => {
			rows.push({
				key,
				label,
				labelParams,
				authoritative,
				sampled,
				agrees: sampled !== null && this.round2(sampled - authoritative) === 0,
			});
		};
		const compare = (key: string, label: string, authoritative: number, samples: SeriesPoint[]) => {
			record(key, label, authoritative, samples.length ? samples[samples.length - 1].y : null);
		};

		compare(
			LK_KEYS.MASS_MONETARY,
			'RESULTS.COMPARE.MONETARY_MASS',
			gameState.currentMassMonetary ?? 0,
			declared.get(LK_KEYS.MASS_MONETARY) ?? []
		);
		if (isJune) {
			compare(LK_KEYS.DU, 'CURRENCY.DU', gameState.currentDU ?? 0, declared.get(LK_KEYS.DU) ?? []);
		} else {
			compare(
				LK_KEYS.BANK_INTEREST_EARNED,
				'RESULTS.COMPARE.INTEREST_EARNED',
				gameState.bankInterestEarned ?? 0,
				declared.get(LK_KEYS.BANK_INTEREST_EARNED) ?? []
			);
			compare(
				LK_KEYS.BANK_MONEY_LOST,
				'RESULTS.COMPARE.MONEY_LOST',
				gameState.bankMoneyLost ?? 0,
				declared.get(LK_KEYS.BANK_MONEY_LOST) ?? []
			);
			compare(
				LK_KEYS.BANK_MONEY_DESTROYED,
				'RESULTS.COMPARE.MONEY_DESTROYED',
				gameState.bankMoneyDestroyed ?? 0,
				declared.get(LK_KEYS.BANK_MONEY_DESTROYED) ?? []
			);
			compare(
				LK_KEYS.BANK_GOODS_EARNED,
				'RESULTS.COMPARE.GOODS_SEIZED',
				gameState.bankGoodsEarned ?? 0,
				declared.get(LK_KEYS.BANK_GOODS_EARNED) ?? []
			);
		}
		compare(
			LK_KEYS.ALIVE_COUNT,
			'RESULTS.COMPARE.HEALTH_ALIVE_COUNT',
			(gameState.playersStates ?? []).filter((p) => p.status !== PLAYER_STATUS.DEAD).length,
			declared.get(LK_KEYS.ALIVE_COUNT) ?? []
		);

		for (const life of lives) {
			const state = (gameState.playersStates ?? []).find((p) => Number(p.idx) === life.idx);
			if (!state) continue;
			const params = { name: life.name, ordinal: life.ordinal };
			record(`life-${life.idx}-coins`, 'RESULTS.COMPARE.HEALTH_LIFE_COINS', state.coins ?? 0, heldCoins.get(life.idx) ?? null, params);
			record(`life-${life.idx}-cards`, 'RESULTS.COMPARE.HEALTH_LIFE_CARDS', cardsValueOf(state), heldCards.get(life.idx) ?? null, params);
		}
		return rows;
	}

	private closeSeries(points: SeriesPoint[], endAt: string, authoritative: number): void {
		if (!points.length) return;
		const last = points[points.length - 1];
		if (new Date(last.x).getTime() >= new Date(endAt).getTime()) return;
		points.push({ x: endAt, y: authoritative });
	}

	/** Money mass between two instants, each declared value weighted by how long it held. */
	private averageMass(mass: SeriesPoint[], fromMs: number, toMs: number): number {
		let current = 0;
		let cursor = fromMs;
		let area = 0;
		for (const point of mass) {
			const at = new Date(point.x).getTime();
			if (at >= toMs) break;
			if (at > fromMs) {
				area += current * (at - cursor);
				cursor = at;
			}
			current = point.y;
		}
		area += current * (toMs - cursor);
		return toMs > fromMs ? area / (toMs - fromMs) : current;
	}

	/**
	 * Velocity as steps of about `sliceMs`, always read per minute: value bought in each slice ÷ money
	 * mass averaged over it, scaled to a minute. Each step starts at its slice and holds until the next;
	 * the game is cut into equal slices so no short last slice gets blown up by the scaling.
	 */
	private velocityPerMinute(
		stream: GecoEventV2[],
		mass: SeriesPoint[],
		startMs: number,
		endMs: number,
		sliceMs: number
	): SeriesPoint[] {
		const minute = 60000;
		const slices = Math.max(1, Math.round((endMs - startMs) / sliceMs));
		const width = (endMs - startMs) / slices;
		if (width <= 0) return [];
		const purchases = stream
			.filter((e) => e.typeEvent === DB_EVENTS.TRANSACTION)
			.map((e) => ({ at: new Date(e.at).getTime(), cost: Number((e.payload as any)?.cost ?? 0) }));
		const points: SeriesPoint[] = [];
		for (let i = 0; i < slices; i++) {
			const from = startMs + i * width;
			const to = from + width;
			const bought = purchases.filter((p) => p.at >= from && p.at < to).reduce((sum, p) => sum + p.cost, 0);
			const massHeld = this.averageMass(mass, from, to);
			if (!massHeld) continue;
			points.push({ x: new Date(from).toISOString(), y: this.round2((bought / massHeld) * (minute / width)) });
		}
		if (points.length) points.push({ x: new Date(endMs).toISOString(), y: points[points.length - 1].y });
		return points;
	}

	/**
	 * Redraws step points (each held until the next, the last one closing the line) as `shape`: `steps`
	 * keeps them, `rounded` leaves a fifth of each step on both sides for a monotone curve to bend through,
	 * `smooth` keeps only each step's middle so one curve runs through them.
	 */
	private shapeSteps(steps: SeriesPoint[], shape: VelocityShape): SeriesPoint[] {
		if (shape === 'steps' || steps.length < 2) return steps;
		const at = (ms: number, y: number): SeriesPoint => ({ x: new Date(ms).toISOString(), y });
		const ms = steps.map((p) => new Date(p.x).getTime());
		const last = steps.length - 2;
		return steps.slice(0, -1).flatMap((step, i) => {
			const inset = (ms[i + 1] - ms[i]) / (shape === 'smooth' ? 2 : 5);
			const left = i === 0 ? ms[i] : ms[i] + inset;
			const right = i === last ? ms[i + 1] : ms[i + 1] - inset;
			return right - left < 1 ? [at(left, step.y)] : [at(left, step.y), at(right, step.y)];
		});
	}

	/** Wall-clock minutes the game ran, 0 when it never started. */
	private durationMin(gameState: GameState, endAt: string): number {
		const started = gameState.gameTimers?.startedAt;
		if (!started) return 0;
		const ms = new Date(endAt).getTime() - new Date(started).getTime();
		return ms > 0 ? Math.round(ms / 60000) : 0;
	}

	/**
	 * When play actually began — everything before it is setup (player-init, first credits, first DU)
	 * and must not be read as a starting figure. Falls back to the timer, then to the last player-init.
	 */
	private playStartAt(gameState: GameState, stream: GecoEventV2[]): string {
		const started = stream.find((e) => e.typeEvent === DB_EVENTS.GAME_STARTED);
		if (started) return started.at;
		if (gameState.gameTimers?.startedAt) return new Date(gameState.gameTimers.startedAt).toISOString();
		const inits = stream.filter((e) => e.typeEvent === DB_EVENTS.PLAYER_INIT);
		return inits.length ? inits[inits.length - 1].at : (stream[0]?.at ?? new Date(0).toISOString());
	}

	private gameEndAt(gameState: GameState, stream: GecoEventV2[]): string {
		const ended = gameState.gameTimers?.endedAt;
		if (ended) return new Date(ended).toISOString();
		if (stream.length) return stream[stream.length - 1].at;
		return new Date().toISOString();
	}

	private mergeTimestamps(...series: SeriesPoint[][]): string[] {
		const seen = new Set<string>();
		for (const points of series) for (const p of points) seen.add(p.x);
		return [...seen].sort((x, y) => new Date(x).getTime() - new Date(y).getTime());
	}

	private stepValueAt(points: SeriesPoint[], atIso: string): number | undefined {
		const at = new Date(atIso).getTime();
		let value: number | undefined;
		for (const point of points) {
			if (new Date(point.x).getTime() > at) break;
			value = point.y;
		}
		return value;
	}

	private round2(x: number): number {
		return Math.round(x * 100) / 100;
	}
}
