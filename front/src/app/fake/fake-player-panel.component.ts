import { Component, Input, inject } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { Router } from '@angular/router';
import { confirmQuit } from '../dialogs/confirm-dialog/confirm-quit';
import confetti from 'canvas-confetti';
import { GAME_TYPE } from '@geco/shared';
import { AudioService } from '../services/audio.service';
import { HapticService, HapticTier, HAPTIC_TIERS } from '../services/haptic.service';
import { I18nService } from '../services/i18n.service';
import { SnackbarService } from '../services/snackbar.service';
import { ThemesService } from '../services/themes.service';
import { PlayerStateService } from '../services/api/player-state.service';
import { tiersFor } from '../services/rankTools';
import { OverlayConfig, tradeOverlay } from '../components/overlay/overlay.component';
import { InformationDialogComponent } from '../dialogs/information-dialog/information-dialog.component';
import { Recipe } from '../models/recipe';
import { Card } from '../models/gameState';
import {
	SOUND_KEYS,
	makeFakeBundle,
	makeFakeRate,
	makeFakeProductionGroup,
	makeFakeProducedCard,
	makeFakeLetter,
	FAKE_PROD_WEIGHT,
	PRICES,
} from './fake-data';

@Component({
	selector: 'app-fake-player-panel',
	templateUrl: './fake-player-panel.component.html',
	styleUrls: ['./fake-player-panel.component.scss'],
})
export class FakePlayerPanelComponent {
	@Input() screenWidth = 1;
	@Input() screenHeight = 1;

	private audioService = inject(AudioService);
	private hapticService = inject(HapticService);
	private themesService = inject(ThemesService);
	private playerStateService = inject(PlayerStateService);
	private i18nService = inject(I18nService);
	private snackbarService = inject(SnackbarService);
	private dialog = inject(MatDialog);
	private router = inject(Router);

	readonly soundKeys = SOUND_KEYS;
	readonly hapticTiers = HAPTIC_TIERS;
	readonly tierIcons = ['⬜', '🟢', '🔵', '🟣', '🥉', '🥈', '🥇'];
	open = false;
	isJune = false;
	autoSeizure = false;

	readonly themeKeys = this.themesService.getThemesKeys();
	themeIndex = Math.max(0, this.themeKeys.indexOf('THEME.EMOJIS'));
	theme = '';

	overlayConfig: OverlayConfig | null = null;
	showPrison = false;
	fakePrison = { remainingTime: 4000, totalTime: 4000 };
	showProdGroup: { recipe: Recipe; cards: Card[] } | null = null;
	showWheel = false;
	private prisonTimeout: any = null;

	private readonly TEST_MS = 4000;

	toggleOpen(): void {
		this.open = !this.open;
	}

	toggleMoney(): void {
		this.isJune = !this.isJune;
		this.reload();
	}

	cycleTheme(): void {
		this.themeIndex = (this.themeIndex + 1) % this.themeKeys.length;
		this.applyTheme();
	}

	get themeLabel(): string {
		return this.themesService.getThemeName(this.themeKeys[this.themeIndex]);
	}

	toggleAutoSeizure(): void {
		this.autoSeizure = !this.autoSeizure;
		this.reload();
	}

	/** Opens the survey in a new tab, with no session behind it so sending does nothing. */
	openFakeSurvey(): void {
		window.open(this.router.serializeUrl(this.router.createUrlTree(['/fake', 'survey'])), '_blank');
	}

	/** Asks to confirm, then leaves the demo board for the home page. */
	quit(): void {
		confirmQuit(this.dialog, this.router, 'DIALOG.QUIT.DEMO');
	}

	private reload(): void {
		this.playerStateService.loadFake(makeFakeBundle(this.typeMoney, this.autoSeizure));
	}

	private applyTheme(): void {
		this.theme = this.themeKeys[this.themeIndex];
		this.themesService.loadTheme(this.themeKeys[this.themeIndex]);
	}

	// ── Overlay tests (all 4s, dismissable) ───────────────────────────────────
	/** Plays the death-then-rebirth overlay, with a sample wealth carried over from the previous life. */
	testReincarnate(): void {
		this.overlayConfig = {
			phases: [
				{
					icon: '☠️',
					text: 'PLAYER.THIS_LIFE_IS_GONE',
					bg: 'reincarnate-death',
					sound: 'dead',
					durationMs: this.TEST_MS,
					dismissable: true,
				},
				{
					icon: '👶',
					title: 'PLAYER.GO_TO_SECOND_LIFE',
					lines: [
						{ key: 'PLAYER.GRANDCHILDREN_TAKE_OVER' },
						{
							key: 'PLAYER.REBIRTH_WEALTH',
							params: {
								amount: this.isJune ? 28.2 : 3,
								unit: this.i18nService.instant(this.isJune ? 'CURRENCY.DU' : 'CURRENCY.EURO'),
							},
						},
					],
					bg: 'reincarnate-rebirth',
					sound: 'angel',
					durationMs: this.TEST_MS,
					dismissable: true,
				},
			],
		};
	}

	testHalfway(): void {
		this.overlayConfig = {
			phases: [
				{
					icon: '⏰',
					text: 'CREDIT.HALFWAY_NUDGE',
					bg: 'halfway',
					sound: 'nudge',
					durationMs: this.TEST_MS,
					dismissable: true,
				},
			],
		};
	}

	testAlarm(): void {
		this.overlayConfig = {
			phases: [
				{
					icon: '⚠️',
					text: 'CREDIT.FINAL_MINUTE',
					bg: 'alarm',
					sound: 'high_alarm',
					durationMs: this.TEST_MS,
					dismissable: true,
				},
			],
		};
	}

	testRateZero(): void {
		this.overlayConfig = {
			phases: [
				{
					icon: '0%',
					text: 'CREDIT.RATE_HURRY',
					bg: 'rate-zero',
					wheel: true,
					sound: 'notif2',
					durationMs: this.TEST_MS,
					dismissable: true,
				},
			],
		};
	}

	testRateDialog(): void {
		const rate = makeFakeRate();
        this.dialog.open(InformationDialogComponent, {
            disableClose:true,
			data: {
				title: this.i18nService.instant('DIALOG.RATE_CHANGED.TITLE'),
				message: this.i18nService.instant('CREDIT.RATE_CHANGED', {
					amount: rate.amount,
					interest: rate.interest,
					pct: Math.round(rate.pct * 100),
				}),
				message2: this.i18nService.instant('CREDIT.RATE_HURRY'),
				sound: 'notif2',
			},
		});
	}

	testFault(): void {
		this.overlayConfig = {
			phases: [
				{
					icon: '🚨',
					title: 'CREDIT.FAULT_OVERLAY_TITLE',
					text: this.autoSeizure ? 'CREDIT.FAULT_OVERLAY_TEXT_AUTO' : 'CREDIT.FAULT_OVERLAY_TEXT',
					bg: 'police',
					sound: this.autoSeizure ? 'police2' : 'police',
					durationMs: this.TEST_MS,
					dismissable: true,
				},
			],
		};
	}

	testPrisonFree(): void {
		this.overlayConfig = {
			phases: [
				{
					icon: '🕊️',
					title: 'PLAYER.OUT_PRISON_TITLE',
					text: 'PLAYER.OUT_PRISON_TEXT',
					bg: 'free',
					sound: 'outPrison',
					durationMs: this.TEST_MS,
					dismissable: true,
				},
			],
		};
		confetti({ particleCount: 160, spread: 110, origin: { y: 0.6 } });
	}

	testTrade(sold: boolean): void {
		const unit = this.i18nService.instant(this.isJune ? 'CURRENCY.DU' : 'CURRENCY.EURO');
		this.overlayConfig = tradeOverlay(sold, `${sold ? '+' : '−'}12.00 ${unit}`);
		this.audioService.playSound(sold ? 'coin' : 'cardFlipBack');
	}

	/** Simulates a DU payout on the board. */
	testDU(): void {
		this.playerStateService.triggerFakeDU();
	}

	testTakeover(): void {
		this.overlayConfig = {
			phases: [
				{
					icon: '🎬',
					title: 'PLAYER.TAKEN_OVER_TITLE',
					text: 'PLAYER.TAKEN_OVER_TEXT',
					bg: 'takeover',
					durationMs: this.TEST_MS,
					dismissable: true,
					button: { labelKey: 'PLAYER.RETAKE' },
				},
			],
		};
	}

	/** Returns the demo board's money type. */
	private get typeMoney(): string {
		return this.isJune ? GAME_TYPE.JUNE : GAME_TYPE.DEBT;
	}

	/** Returns the wealth to jump to for each tier preview of the current money type, starting from zero. */
	get tierTargets(): number[] {
		return [0, ...tiersFor(PRICES[this.typeMoney][0])];
	}

	/** Jumps the demo board to a wealth, to preview the matching tier. */
	setWealth(wealth: number): void {
		this.playerStateService.setFakeWealth(wealth);
	}

	/** Adds or removes one euro or DU of wealth on the demo board, to step through the tiers. */
	addWealth(delta: number): void {
		this.playerStateService.addFakeWealth(delta);
	}

	setCreditRemaining(seconds: number): void {
		this.playerStateService.setFakeCreditRemaining(seconds * 1000);
	}

	testRefused(): void {
		this.audioService.playSound('glitch');
		this.snackbarService.showError(this.i18nService.instant('CREDIT.REFUSED_NEGOTIATE'));
	}

	testSettled(): void {
		this.audioService.playSound('done');
		this.snackbarService.showSuccess(this.i18nService.instant('CREDIT.CREDIT_SETTLED'));
	}

	onOverlayDone(): void {
		this.overlayConfig = null;
	}

	testPrison(): void {
		this.fakePrison = { remainingTime: this.TEST_MS, totalTime: this.TEST_MS };
		this.showPrison = true;
		clearTimeout(this.prisonTimeout);
		this.prisonTimeout = setTimeout(() => (this.showPrison = false), this.TEST_MS);
	}

	toggleProdGroup(): void {
		this.showProdGroup = this.showProdGroup ? null : makeFakeProductionGroup(this.typeMoney);
	}

	toggleWheel(): void {
		this.showWheel = !this.showWheel;
	}

	triggerProduction(): void {
		if (!this.showProdGroup) this.showProdGroup = makeFakeProductionGroup(this.typeMoney);
		this.playerStateService.triggerFakeProduction(
			makeFakeLetter(),
			FAKE_PROD_WEIGHT,
			makeFakeProducedCard(this.typeMoney),
			makeFakeProductionGroup(this.typeMoney).cards
		);
	}

	playSound(key: string): void {
		this.audioService.playSound(key);
	}

	vibrateTier(tier: HapticTier): void {
		this.hapticService.vibrate(tier);
	}
}
