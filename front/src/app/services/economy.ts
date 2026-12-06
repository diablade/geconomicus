import { CREDIT_STATUS } from '@geco/shared';
import { Rules } from '../models/rules';
import { Credit } from '../models/gameState';

export interface CreditTerms {
	amount: number;
	interest: number;
	pct: number;
	tier: number;
}

/**
 * Terms the auto-bank offers at this average money: the deepest tier whose threshold the
 * average is below, else the default credit. Mirrors the back's `computeEffectiveRate`.
 */
export function autoBankRate(avg: number, rules: Rules): CreditTerms {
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

/** True while a credit still weighs on its borrower: running, paused, waiting or in default. */
export function isCreditActive(credit: Credit): boolean {
	return (
		credit.status === CREDIT_STATUS.RUNNING ||
		credit.status === CREDIT_STATUS.REQUESTING ||
		credit.status === CREDIT_STATUS.PAUSED ||
		credit.status === CREDIT_STATUS.IDLE ||
		credit.status === CREDIT_STATUS.FAULT
	);
}

/** Milliseconds until the next Universal Dividend, counted from the round's start; 0 once the round is over. */
export function nextDUInMs(rules: Rules, remainingMs: number): number {
	const totalRoundMs = (rules.roundMinutes || 0) * 60000;
	const duIntervalMs = (rules.timerDUInterval || 60) * 1000;
	return remainingMs > 0 ? duIntervalMs - (Math.max(0, totalRoundMs - remainingMs) % duIntervalMs) : 0;
}

/** mm:ss (or ss) countdown label, empty when nothing is left. */
export function formatCountdown(ms: number): string {
	if (!ms || ms <= 0) return '';
	const total = Math.ceil(ms / 1000);
	const m = Math.floor(total / 60);
	const s = total % 60;
	return m > 0 ? `${m}:${s.toString().padStart(2, '0')}` : `${s}s`;
}

/** Terms a borrower is offered right now: the auto-bank tier, or the default credit when a human banker sets the terms. */
export function creditOffer(avg: number, rules: Rules): CreditTerms {
	return autoBankRate(avg, rules.autoBank ? rules : { ...rules, rateSchedule: [] });
}
