import { Component, OnDestroy, OnInit } from '@angular/core';
import { Subscription, finalize, merge } from 'rxjs';
import { ChartConfiguration } from 'chart.js';
import * as _ from 'lodash';
import { GAME_TYPE, GameType, SurveyProfileField } from '@geco/shared';
import { SurveyService } from '../services/api/survey.service';
import { I18nService } from '../services/i18n.service';
import { feelingsChartData, feelingsChartOptions } from '../services/feelings-chart';
import { PROFILE_QUESTIONS, profileOptionKey } from '../survey/survey-profile';
import { BUBBLE_MAX, CaseFilter, FeelingSummary, ResearchRow, emptyCaseFilter, matchesCase, summarizeFeelings } from './research';

type ResultsMode = 'cloud' | 'percent';

interface CaseView {
	filter: CaseFilter;
	answers: number;
	feelings: FeelingSummary[];
	cloud?: ChartConfiguration<'bubble'>['data'];
	cloudOptions?: ChartConfiguration<'bubble'>['options'];
}

interface SessionOption {
	id: string;
	name: string;
	date: string;
	answers: number;
}

interface CloudPoint {
	x: number;
	y: number;
	count: number;
	percent: number;
	size: number;
}

const CASE_COLORS = ['#2c7fb8', '#d97e12', '#2e7d32', '#6a4c93', '#c2185b', '#00897b', '#5d4037', '#455a64'];

@Component({
	selector: 'app-surveys',
	templateUrl: './surveys.component.html',
	styleUrls: ['./surveys.component.scss'],
})
export class SurveysComponent implements OnInit, OnDestroy {
	readonly PROFILE_QUESTIONS = PROFILE_QUESTIONS;
	readonly MONEYS: GameType[] = [GAME_TYPE.DEBT, GAME_TYPE.JUNE];
	readonly JUNE = GAME_TYPE.JUNE;
	readonly NOT_GIVEN = '';
	readonly HALF_WIDTH_FIELDS: SurveyProfileField[] = ['ageRange', 'gender', 'playedBefore', 'economicsLevel'];
	readonly BUBBLE_MAX = BUBBLE_MAX;
	readonly CASE_COLORS = CASE_COLORS;
	readonly MODES: { value: ResultsMode; label: string }[] = [
		{ value: 'cloud', label: 'RESEARCH.MODE_CLOUD' },
		{ value: 'percent', label: 'RESEARCH.MODE_PERCENT' },
	];
	readonly optionKey = profileOptionKey;
	mode: ResultsMode = 'cloud';
	rows: ResearchRow[] = [];
	sessions: SessionOption[] = [];
	gameNumbers: number[] = [];
	cases: CaseView[] = [];
	loading = true;
	private translationSub?: Subscription;

	constructor(
		private surveyService: SurveyService,
		private i18nService: I18nService
	) {
		this.i18nService.loadNamespace('survey');
		this.i18nService.loadNamespace('research');
	}

	/** Loads every answer once, lists the sessions and game numbers found in them, opens two cases, and redraws the charts when translations arrive. */
	ngOnInit(): void {
		this.translationSub = merge(this.i18nService.onLangChange(), this.i18nService.onTranslationChange()).subscribe(() =>
			this.cases.forEach((view) => this.buildCloud(view))
		);
		this.surveyService
			.getResearchRows()
			.pipe(finalize(() => (this.loading = false)))
			.subscribe((rows) => {
				this.rows = rows ?? [];
				this.sessions = _.orderBy(
					Object.values(_.groupBy(this.rows, 'sessionId')).map((answers) => ({
						id: answers[0].sessionId,
						name: answers[0].sessionName,
						date: answers[0].sessionDate,
						answers: answers.length,
					})),
					'date',
					'desc'
				);
				this.gameNumbers = _.sortBy(_.uniq(this.rows.map((row) => row.gameNumber)));
				this.cases = [this.newCase(), this.newCase()];
			});
	}

	/** Stops redrawing charts on translation changes. */
	ngOnDestroy(): void {
		this.translationSub?.unsubscribe();
	}

	/** A case built on the given filter, already computed. */
	newCase(filter: CaseFilter = emptyCaseFilter()): CaseView {
		const view: CaseView = { filter, answers: 0, feelings: [] };
		this.refresh(view);
		return view;
	}

	/** Recomputes the answers kept by a case, its percentages and its bubble cloud. */
	refresh(view: CaseView): void {
		const kept = this.rows.filter((row) => matchesCase(row, view.filter));
		view.answers = kept.length;
		view.feelings = summarizeFeelings(kept);
		this.buildCloud(view);
	}

	/** Draws a case as the results page's bubble cloud, each bubble sized like its percentage bubble so pooled games never blow it up. */
	buildCloud(view: CaseView): void {
		const translate = (key: string) => this.i18nService.instant(key);
		const dims = view.feelings.map((feeling, index) => ({
			...feeling,
			index,
			points: feeling.steps
				.filter((step) => step.count)
				.map((step): CloudPoint => ({ x: index, y: step.value, count: step.count, percent: step.percent, size: step.size })),
		}));
		view.cloud = feelingsChartData(dims, translate, (point) => point.size / 2);
		view.cloudOptions = feelingsChartOptions<CloudPoint>(dims, translate, (point) =>
			this.i18nService.instant('RESEARCH.STEP', { count: point.count, percent: point.percent || '<1' })
		);
	}

	/** Adds a case on the right, starting from the filters of the last one so only what differs needs changing. */
	addCase(): void {
		this.cases.push(this.newCase(_.cloneDeep(this.cases[this.cases.length - 1]?.filter ?? emptyCaseFilter())));
	}

	/** Removes one case. */
	removeCase(index: number): void {
		this.cases.splice(index, 1);
	}

	/** Letter naming a case: A, B, C… */
	caseLetter(index: number): string {
		return String.fromCharCode(65 + (index % 26));
	}
}
