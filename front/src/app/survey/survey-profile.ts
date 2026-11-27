import { SURVEY_NO_ANSWER, SURVEY_PROFILE, SurveyProfileField } from '@geco/shared';

export const PROFILE_FIELDS = Object.keys(SURVEY_PROFILE) as SurveyProfileField[];

export interface ProfileQuestion {
	field: SurveyProfileField;
	i18n: string;
	options: readonly string[];
}

export const PROFILE_QUESTIONS: ProfileQuestion[] = [
	{ field: 'ageRange', i18n: 'SURVEY.AGE_RANGE', options: SURVEY_PROFILE.ageRange },
	{ field: 'gender', i18n: 'SURVEY.GENDER', options: SURVEY_PROFILE.gender },
	{ field: 'occupation', i18n: 'SURVEY.OCCUPATION', options: SURVEY_PROFILE.occupation },
	{ field: 'playedBefore', i18n: 'SURVEY.PLAYED_BEFORE', options: SURVEY_PROFILE.playedBefore },
	{ field: 'economicsLevel', i18n: 'SURVEY.ECONOMICS_LEVEL', options: SURVEY_PROFILE.economicsLevel },
];

/** Translation key of one answer to a profile question. */
export const profileOptionKey = (question: ProfileQuestion, option: string): string =>
	option === SURVEY_NO_ANSWER ? 'SURVEY.NO_ANSWER' : `${question.i18n}.${option.toUpperCase()}`;
