import { DB_EVENTS } from '@geco/shared';
import { GecoEventV2 } from '../models/geco-event';
import { feedEvents } from './feed';

/** Builds a minimal event of the given type at the given second. */
const ev = (id: string, typeEvent: string, second: number): GecoEventV2 =>
	({ _id: id, typeEvent, sessionId: 's', at: new Date(2026, 0, 1, 0, 0, second).toISOString() }) as GecoEventV2;

describe('feedEvents', () => {
	it('keeps every feed event, newest first, dropping types the feed ignores', () => {
		const events = [
			ev('a', DB_EVENTS.TRANSACTION, 1),
			ev('b', DB_EVENTS.PRODUCTION, 5),
			ev('c', DB_EVENTS.ACTION_STEAL, 6),
			ev('d', DB_EVENTS.CREDIT_NEW, 3),
			ev('e', DB_EVENTS.CREDIT_FAULT, 4),
			ev('f', DB_EVENTS.TRANSACTION, 2),
		];
		expect(feedEvents(events).map((e) => e._id)).toEqual(['b', 'e', 'd', 'f', 'a']);
	});

	it('shows one line per dividend however many players received it', () => {
		const events = [
			ev('du1', DB_EVENTS.DISTRIB_DU, 10),
			ev('du2', DB_EVENTS.DISTRIB_DU, 10),
			ev('du3', DB_EVENTS.DISTRIB_DU, 10),
			ev('buy', DB_EVENTS.TRANSACTION, 9),
			ev('old-du', DB_EVENTS.DISTRIB_DU, 0),
		];
		expect(feedEvents(events).map((e) => e._id)).toEqual(['du1', 'buy', 'old-du']);
	});

	it('lists an event received twice only once', () => {
		const events = [ev('x', DB_EVENTS.TRANSACTION, 1), ev('x', DB_EVENTS.TRANSACTION, 1), ev('y', DB_EVENTS.PRODUCTION, 2)];
		expect(feedEvents(events).map((e) => e._id)).toEqual(['y', 'x']);
	});
});
