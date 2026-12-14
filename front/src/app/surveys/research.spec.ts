import { GAME_TYPE } from '@geco/shared';
import { Feedback } from '../models/feedback';
import { BUBBLE_MAX, ResearchRow, emptyCaseFilter, matchesCase, summarizeFeelings } from './research';

/** Builds one stored answer with the given overrides. */
const row = (overrides: Partial<ResearchRow>): ResearchRow => ({
	...new Feedback(),
	sessionId: 's1',
	gameStateId: 'g1',
	createdAt: '2026-03-10T14:00:00',
	sessionName: 'Atelier',
	sessionDate: '2026-03-10T09:00:00',
	gameNumber: 1,
	typeMoney: GAME_TYPE.DEBT,
	...overrides,
});

describe('research', () => {
	it('keeps every answer with an empty filter and narrows on each criterion', () => {
		const woman = row({ gender: 'woman' });
		const secondGame = row({ gameNumber: 2, typeMoney: GAME_TYPE.JUNE });
		const filter = emptyCaseFilter();
		expect([woman, secondGame].filter((r) => matchesCase(r, filter)).length).toBe(2);

		filter.profile.gender = ['woman'];
		expect(matchesCase(woman, filter)).toBeTrue();
		expect(matchesCase(secondGame, filter)).toBeFalse();

		const byGame = { ...emptyCaseFilter(), gameNumber: 2, money: GAME_TYPE.JUNE };
		expect(matchesCase(secondGame, byGame)).toBeTrue();
		expect(matchesCase(woman, byGame)).toBeFalse();

		expect(matchesCase(woman, { ...emptyCaseFilter(), from: '2026-03-10', to: '2026-03-10' })).toBeTrue();
		expect(matchesCase(woman, { ...emptyCaseFilter(), from: '2026-03-11' })).toBeFalse();
	});

	it('sizes bubbles by share so pooling many answers never grows them past the cap', () => {
		const many = Array.from({ length: 900 }, () => row({ depressedHappy: 3 }));
		const happy = summarizeFeelings([...many, row({ depressedHappy: -1 }), row({ depressedHappy: 0 })])[0];
		expect(happy.answered).toBe(901);
		expect(happy.steps.find((s) => s.value === 3)?.size).toBe(BUBBLE_MAX);
		expect(happy.steps.find((s) => s.value === -1)?.count).toBe(1);
		expect(happy.steps.find((s) => s.value === -1)?.size).toBeGreaterThan(0);
		expect(happy.mean).toBeCloseTo((900 * 3 - 1) / 901, 5);
	});

	it('summarizes how players saw the group apart from their own answer, skipping answers sent before the group questions', () => {
		const sawGreedy = row({ greedyGenerous: 2, others: { ...new Feedback().others, greedyGenerous: -3 } });
		const before = row({ greedyGenerous: 1, others: undefined as unknown as ResearchRow['others'] });
		const [, , poorRich, , , greedy] = summarizeFeelings([sawGreedy, before]);
		expect(greedy.key).toBe('greedyGenerous');
		expect(greedy.mean).toBeCloseTo(1.5, 5);
		expect(greedy.group?.answered).toBe(1);
		expect(greedy.group?.mean).toBe(-3);
		expect(poorRich.group).toBeUndefined();
	});
});
