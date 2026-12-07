import { GAME_TYPE } from '@geco/shared';
import { Card } from '../models/gameState';

export const BASE_CARD_TIERS = [6, 8, 10, 12, 15, 18];

/** Returns the tier thresholds in euros or DU: the base-card ladder times the price of a level-1 card, so one ladder fits both money types. */
export function tiersFor(baseCardPrice: number): number[] {
	return BASE_CARD_TIERS.map((at) => at * (baseCardPrice || 1));
}

/** Returns a player's wealth, money plus the price of every card held with debt left out, in euros for a debt game and in DU for a June game. */
export function wealthOf(coins: number, cards: Card[], typeMoney: string, currentDU: number): number {
	const cardsValue = cards.reduce((sum, card) => sum + (card.price ?? 0), 0);
	const money = typeMoney === GAME_TYPE.JUNE ? (currentDU ? coins / currentDU : 0) : coins;
	return money + cardsValue;
}

/** Returns where this wealth sits on the tier track: the tier reached from 0 to 6, the next threshold, the marks, and the progress in percent. */
export function rankOf(wealth: number, baseCardPrice: number) {
	const tiers = tiersFor(baseCardPrice);
	const max = tiers[tiers.length - 1];
	const tier = tiers.filter((at) => wealth >= at).length;
	return {
		wealth,
		tier,
		next: tiers[tier] as number | undefined,
		max,
		marks: tiers.slice(0, -1),
		progress: Math.min(wealth / max, 1) * 100,
	};
}
