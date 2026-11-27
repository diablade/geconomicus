import { formatDate } from '@angular/common';
import { GameType, SurveyProfileField } from '@geco/shared';
import { Feedback, Feelings } from '../models/feedback';
import { FEELING_DIMS } from '../services/session-results.service';
import { PROFILE_FIELDS } from '../survey/survey-profile';

export interface ResearchRow extends Feedback {
	sessionId: string;
	gameStateId: string;
	createdAt: string;
	sessionName: string;
	sessionDate: string;
	gameNumber: number;
	typeMoney: GameType;
}

export interface CaseFilter {
	sessionIds: string[];
	from: string;
	to: string;
	gameNumber: number | null;
	money: GameType | null;
	profile: Record<SurveyProfileField, string[]>;
}

export interface ScaleStep {
	value: number;
	count: number;
	percent: number;
	size: number;
}

export interface FeelingSummary {
	key: keyof Feelings;
	negative: string;
	positive: string;
	answered: number;
	mean: number | null;
	steps: ScaleStep[];
}

export const BUBBLE_MAX = 34;
const BUBBLE_MIN = 4;
const SCALE_VALUES = [-3, -2, -1, 1, 2, 3];

/** A filter that keeps every answer. */
export const emptyCaseFilter = (): CaseFilter => ({
	sessionIds: [],
	from: '',
	to: '',
	gameNumber: null,
	money: null,
	profile: Object.fromEntries(PROFILE_FIELDS.map((field) => [field, []])) as unknown as Record<SurveyProfileField, string[]>,
});

/** Whether one answer passes every filter of a case; an empty list or a null choice keeps everything, and the period is read on the local day it was answered. */
export const matchesCase = (row: ResearchRow, filter: CaseFilter): boolean => {
	const day = formatDate(row.createdAt, 'yyyy-MM-dd', 'en-US');
	return (
		(!filter.sessionIds.length || filter.sessionIds.includes(row.sessionId)) &&
		(!filter.from || day >= filter.from) &&
		(!filter.to || day <= filter.to) &&
		(filter.gameNumber === null || filter.gameNumber === row.gameNumber) &&
		(filter.money === null || filter.money === row.typeMoney) &&
		PROFILE_FIELDS.every((field) => !filter.profile[field].length || filter.profile[field].includes(row[field]))
	);
};

/**
 * Per feeling: how many answered it, their mean, and one bubble per scale step whose area follows its share of those answers.
 * A blank answer (0) is left out, and the share caps the bubble at BUBBLE_MAX however many games are pooled.
 */
export const summarizeFeelings = (rows: ResearchRow[]): FeelingSummary[] =>
	FEELING_DIMS.map((dim) => {
		const values = rows.map((row) => Number(row[dim.key])).filter((value) => SCALE_VALUES.includes(value));
		const answered = values.length;
		return {
			...dim,
			answered,
			mean: answered ? values.reduce((sum, value) => sum + value, 0) / answered : null,
			steps: SCALE_VALUES.map((value) => {
				const count = values.filter((answer) => answer === value).length;
				const share = answered ? count / answered : 0;
				return {
					value,
					count,
					percent: Math.round(share * 100),
					size: count ? Math.max(BUBBLE_MIN, Math.round(BUBBLE_MAX * Math.sqrt(share))) : 0,
				};
			}),
		};
	});
