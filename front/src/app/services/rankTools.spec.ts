import { GAME_TYPE } from '@geco/shared';
import { rankOf, wealthOf } from './rankTools';
import { Card } from '../models/gameState';

/** Builds cards carrying only the prices the wealth sum reads. */
const cardsPriced = (...prices: number[]) => prices.map((price) => ({ price }) as Card);

describe('rankTools', () => {
	it('counts euros plus card prices in a debt game', () => {
		expect(wealthOf(3, cardsPriced(1, 1, 2), GAME_TYPE.DEBT, 0)).toBe(7);
	});

	it('counts coins in DU plus card prices in a June game', () => {
		expect(wealthOf(5, cardsPriced(3, 3, 3, 3), GAME_TYPE.JUNE, 0.5)).toBe(22);
	});

	it('reaches a tier exactly at its threshold and points to the next one', () => {
		expect(rankOf(5.9, 1)).toEqual(jasmine.objectContaining({ tier: 0, next: 6 }));
		expect(rankOf(6, 1)).toEqual(jasmine.objectContaining({ tier: 1, next: 8 }));
	});

	it('scales the thresholds with the price of a level-1 card', () => {
		expect(rankOf(22, 3)).toEqual(jasmine.objectContaining({ tier: 1, next: 24, max: 54 }));
	});

	it('stops at gold with no next threshold and a full track', () => {
		expect(rankOf(60, 3)).toEqual(jasmine.objectContaining({ tier: 6, next: undefined, progress: 100 }));
	});
});
