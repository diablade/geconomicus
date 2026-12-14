import { Component, OnInit } from '@angular/core';
import { SurveyService } from '../services/api/survey.service';
import { MatDialog } from '@angular/material/dialog';
import { Subscription } from 'rxjs';
import { ActivatedRoute, Router } from '@angular/router';
import * as _ from 'lodash';
import { SURVEY_NO_ANSWER } from '@geco/shared';
import { I18nService } from '../services/i18n.service';
import { LocalStorageService } from '../services/local-storage/local-storage.service';
import { FEELING_DIMS, GROUP_DIMS } from '../services/session-results.service';
import { Feedback } from '../models/feedback';
import { InformationDialogComponent } from '../dialogs/information-dialog/information-dialog.component';
import { PROFILE_FIELDS, PROFILE_QUESTIONS, profileOptionKey } from './survey-profile';

const PROFILE_STORAGE_KEY = 'surveyProfile';
const SCALE = [-3, -2, -1, 1, 2, 3].map((value) => ({
	value,
	strength: Math.abs(value),
	degree: `SURVEY.DEGREE_${Math.abs(value)}`,
	pole: value < 0 ? ('negative' as const) : ('positive' as const),
}));

@Component({
	selector: 'app-survey',
	templateUrl: './survey.component.html',
	styleUrls: ['./survey.component.scss'],
})
export class SurveyComponent implements OnInit {
	readonly PROFILE_QUESTIONS = PROFILE_QUESTIONS;
	readonly FEELING_DIMS = FEELING_DIMS;
	readonly GROUP_DIMS = GROUP_DIMS;
	readonly SCALE = SCALE;
	readonly NO_ANSWER = SURVEY_NO_ANSWER;
	readonly EXAMPLE_VALUE = 2;
	readonly optionKey = profileOptionKey;
	sessionId = '';
	avatarIdx = '';
	gameStateId = '';
	private subscription: Subscription | undefined;
	feedback: Feedback = new Feedback();
	profileCollapsed = false;

	constructor(
		private route: ActivatedRoute,
		private i18nService: I18nService,
		private router: Router,
		private surveyService: SurveyService,
		private localStorageService: LocalStorageService,
		private dialog: MatDialog
	) {
		this.i18nService.loadNamespace('survey');
	}

	/** Reads the route, prefills the profile kept on this device, then loads the saved answers when editing. */
	ngOnInit(): void {
		this.subscription = this.route.params.subscribe((params) => {
			this.sessionId = params['sessionId'];
			this.avatarIdx = params['avatarIdx'];
			this.gameStateId = params['gameStateId'];
			this.prefillProfile();
			if (params['edit'] === 'edit') {
				this.loadExistingFeedback();
			}
		});
	}

	/** Copies the profile this device kept, and marks the player as returning when it was kept in another session. */
	prefillProfile() {
		const stored = this.localStorageService.getItem(PROFILE_STORAGE_KEY);
		if (!stored) {
			return;
		}
		Object.assign(this.feedback, _.pick(stored, PROFILE_FIELDS));
		if (stored.sessionId !== this.sessionId) {
			this.feedback.playedBefore = 'yes';
		}
		this.profileCollapsed = this.isProfileComplete();
	}

	/** Loads the answers already sent for this game, keeping the device profile where the saved one is blank. */
	loadExistingFeedback() {
		this.surveyService
			.getPreviousFeedback(this.sessionId, this.gameStateId, this.avatarIdx)
			.subscribe((feedback) => {
				Object.assign(this.feedback, _.omitBy(feedback, (value) => value === ''));
				this.profileCollapsed = this.isProfileComplete();
			});
	}

	/** Whether every profile question has an answer, "prefer not to say" included. */
	isProfileComplete(): boolean {
		return PROFILE_FIELDS.every((field) => this.feedback[field] !== '');
	}

	/** The scale step matching an answer, if one was picked. */
	chosenStep(value: number) {
		return SCALE.find((step) => step.value === value);
	}

	/** How many of the questions, about oneself and about the group, have been answered. */
	answeredFeelings(): number {
		return (
			FEELING_DIMS.filter((dim) => this.feedback[dim.key] !== 0).length +
			GROUP_DIMS.filter((dim) => this.feedback.others[dim.key] !== 0).length
		);
	}

	/** Sends the answers, keeps the profile on this device for the next game, then returns to the lobby. */
	sendFeedback() {
		if (this.sessionId || this.avatarIdx || this.gameStateId) {
			this.surveyService
				.sendFeedback(this.sessionId, this.gameStateId, this.avatarIdx, this.feedback)
				.subscribe(() => {
					this.localStorageService.setItem(PROFILE_STORAGE_KEY, {
						sessionId: this.sessionId,
						..._.pick(this.feedback, PROFILE_FIELDS),
					});
					this.dialog
						.open(InformationDialogComponent, {
							disableClose: true,
							data: {
								title: this.i18nService.instant('SURVEY.THANK_YOU'),
								message: this.i18nService.instant('BACK_TO_LOBBY'),
								timerBtn: 3,
							},
						})
						.afterClosed()
						.subscribe(() => {
							this.router.navigate(['avatar', this.sessionId, this.avatarIdx]);
						});
				});
		}
	}
}
