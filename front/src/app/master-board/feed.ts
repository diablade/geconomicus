import { DB_EVENTS } from '@geco/shared';
import { GecoEventV2 } from '../models/geco-event';

export const FEED_LINES: Record<string, { key: string; tone: string }> = {
	[DB_EVENTS.TRANSACTION]: { key: 'MASTER.FEED.BOUGHT', tone: 'tone-trade' },
	[DB_EVENTS.PRODUCTION]: { key: 'MASTER.FEED.SQUARE', tone: 'tone-square' },
	[DB_EVENTS.CREDIT_NEW]: { key: 'MASTER.FEED.CREDIT', tone: 'tone-credit' },
	[DB_EVENTS.CREDIT_FAULT]: { key: 'MASTER.FEED.FAULT', tone: 'tone-fault' },
	[DB_EVENTS.DISTRIB_DU]: { key: 'MASTER.FEED.DU', tone: 'tone-du' },
};

/** Every feed-worthy event received so far, newest first, once each and one line per Universal Dividend however many players received it. */
export function feedEvents(events: GecoEventV2[]): GecoEventV2[] {
	const seenIds = new Set<string>();
	const seenDU = new Set<string>();
	return events
		.filter((e) => FEED_LINES[e.typeEvent])
		.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())
		.filter((e) => {
			if (seenIds.has(e._id)) return false;
			seenIds.add(e._id);
			if (e.typeEvent !== DB_EVENTS.DISTRIB_DU) return true;
			if (seenDU.has(e.at)) return false;
			seenDU.add(e.at);
			return true;
		});
}
