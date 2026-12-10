import { Component, OnDestroy, OnInit } from '@angular/core';
import { Subscription } from 'rxjs';
import { ActivatedRoute, Router } from '@angular/router';
import { faCamera, faChevronLeft, faChevronRight, faWandMagicSparkles } from '@fortawesome/free-solid-svg-icons';
import { AvatarService } from '../services/api/avatar.service';
import { Avatar } from '../models/avatar';
import { I18nService } from '../services/i18n.service';
import {
	createSvg,
	properties,
	getBackgroundStyle,
	getRandomBackgroundBoard,
	getRandomAvatar,
	isLightBoard,
	hairPalette,
	skinPalette,
	boardPalette,
} from '../services/avatarTools';
import { SnackbarService } from '../services/snackbar.service';

@Component({
	selector: 'app-avatar-settings',
	templateUrl: './avatar-settings.component.html',
	styleUrls: ['./avatar-settings.component.scss'],
})
export class AvatarSettingsComponent implements OnInit, OnDestroy {
	protected readonly boardPalette = boardPalette;
	protected readonly isLightBoard = isLightBoard;
	protected readonly properties = properties;
	protected readonly skinPalette = skinPalette;
	protected readonly hairPalette = hairPalette;
	protected readonly boardGradients = [1, 2, 3, 4, 5, 6, 7].map((n) => 'bgGradien' + n);
	protected readonly traits = [
		{ key: 'hair', label: 'AVATAR.HAIR', step: (up: boolean) => this.changeHair(up) },
		{ key: 'eyes', label: 'AVATAR.EYES', step: (up: boolean) => this.changeEyes(up) },
		{ key: 'eyebrows', label: 'AVATAR.EYEBROWS', step: (up: boolean) => this.changeEyeBrows(up) },
		{ key: 'mouth', label: 'AVATAR.MOUTH', step: (up: boolean) => this.changeMouth(up) },
		{ key: 'glasses', label: 'AVATAR.GLASSES', step: (up: boolean) => this.changeGlasses(up) },
		{ key: 'earrings', label: 'AVATAR.EARRINGS', step: (up: boolean) => this.changeEarrings(up) },
		{ key: 'features', label: 'AVATAR.FEATURES', step: (up: boolean) => this.changeFeature(up) },
	];
	getBackgroundStyle = getBackgroundStyle;
	getRandomBackgroundBoard = getRandomBackgroundBoard;
	sessionId = '';
	avatarIdx = 0;
	avatar: Avatar | undefined;
	subscription: Subscription | undefined;
	faChevronLeft = faChevronLeft;
	faChevronRight = faChevronRight;
	faWandMagicSparkles = faWandMagicSparkles;
	faCamera = faCamera;

	skin = '#f2d3b1';
	hairColor = '#ac6511';

	constructor(
		private route: ActivatedRoute,
		private router: Router,
		private avatarService: AvatarService,
		private i18nService: I18nService,
		private toastr: SnackbarService
	) {
		this.i18nService.loadNamespace('avatar');
	}
	ngOnDestroy(): void {
		if (this.subscription) {
			this.subscription.unsubscribe();
		}
	}
	ngOnInit(): void {
		this.subscription = this.route.params.subscribe((params) => {
			this.sessionId = params['sessionId'];
			this.avatarIdx = params['avatarIdx'];
			this.avatarService.loadAvatar(this.sessionId, this.avatarIdx, true).subscribe({
				next: (result) => {
					if (result.success && result.data) {
						const avatar = result.data.avatar ?? result.data;
						this.avatar = { ...avatar };
						if (this.avatar?.image === '' || this.avatar?.image === undefined) {
							this.randomize();
							this.randomizeBg();
						} else {
							this.skin = '#' + this.avatar.skinColor;
							this.hairColor = '#' + this.avatar.hairColor;
						}
					}
				},
				error: (err) => {
					this.toastr.showError(this.i18nService.instant(err));
				},
			});
		});
	}

	saveAndClose() {
		this.avatarService.updateAvatar(this.sessionId, this.avatarIdx, this.avatar!).subscribe({
			next: (result) => {
				if (result.success) {
					this.toastr.showSuccess(this.i18nService.instant('AVATAR.UPDATED'));
					this.close();
				} else {
					this.toastr.showError(this.i18nService.instant(result.error || 'ERROR.UNKNOWN'));
				}
			},
			error: (err) => {
				this.toastr.showError(this.i18nService.instant(err.error || 'ERROR.UNKNOWN'));
			},
		});
	}
	/** Goes back to the player's lobby, telling it whether the avatar was just created. */
	close() {
		this.router.navigate(['avatar', this.sessionId, this.avatarIdx], {
			state: { firstJoin: history.state?.firstJoin === true },
		});
	}

	changeEyes(increment: boolean) {
		if (increment && this.avatar!.eyes < properties.eyes.default.length - 1) {
			this.avatar!.eyes++;
		} else if (!increment && this.avatar!.eyes > 0) {
			this.avatar!.eyes--;
		} else if (increment && this.avatar?.eyes == properties.eyes.default.length - 1) {
			this.avatar!.eyes = 0;
		} else if (!increment && this.avatar?.eyes == 0) {
			this.avatar!.eyes = properties.eyes.default.length - 1;
		}
		this.updateSvg();
	}

	changeEarrings(increment: boolean) {
		if (increment && this.avatar!.earrings < properties.earrings.default.length - 1) {
			this.avatar!.earrings++;
		} else if (!increment && this.avatar!.earrings > -1) {
			this.avatar!.earrings--;
		} else if (increment && this.avatar!.earrings == properties.earrings.default.length - 1) {
			this.avatar!.earrings = -1;
		} else if (!increment && this.avatar!.earrings == -1) {
			this.avatar!.earrings = properties.earrings.default.length - 1;
		}
		this.updateSvg();
	}

	changeEyeBrows(increment: boolean) {
		if (increment && this.avatar!.eyebrows < properties.eyebrows.default.length - 1) {
			this.avatar!.eyebrows++;
		} else if (!increment && this.avatar!.eyebrows > 0) {
			this.avatar!.eyebrows--;
		} else if (increment && this.avatar!.eyebrows == properties.eyebrows.default.length - 1) {
			this.avatar!.eyebrows = 0;
		} else if (!increment && this.avatar!.eyebrows == 0) {
			this.avatar!.eyebrows = properties.eyebrows.default.length - 1;
		}
		this.updateSvg();
	}

	changeFeature(increment: boolean) {
		if (increment && this.avatar!.features < properties.features.default.length - 1) {
			this.avatar!.features++;
		} else if (!increment && this.avatar!.features > -1) {
			this.avatar!.features--;
		} else if (increment && this.avatar!.features == properties.features.default.length - 1) {
			this.avatar!.features = -1;
		} else if (!increment && this.avatar!.features == -1) {
			this.avatar!.features = properties.features.default.length - 1;
		}
		this.updateSvg();
	}

	changeHair(increment: boolean) {
		if (increment && this.avatar!.hair < properties.hair.default.length - 1) {
			this.avatar!.hair++;
		} else if (!increment && this.avatar!.hair > 0) {
			this.avatar!.hair--;
		} else if (increment && this.avatar!.hair == properties.hair.default.length - 1) {
			this.avatar!.hair = 0;
		} else if (!increment && this.avatar!.hair == 0) {
			this.avatar!.hair = properties.hair.default.length - 1;
		}
		this.updateSvg();
	}

	changeGlasses(increment: boolean) {
		if (increment && this.avatar!.glasses < properties.glasses.default.length - 1) {
			this.avatar!.glasses++;
		} else if (!increment && this.avatar!.glasses > -1) {
			this.avatar!.glasses--;
		} else if (increment && this.avatar!.glasses == properties.glasses.default.length - 1) {
			this.avatar!.glasses = -1;
		} else if (!increment && this.avatar!.glasses == -1) {
			this.avatar!.glasses = properties.glasses.default.length - 1;
		}
		this.updateSvg();
	}

	changeMouth(increment: boolean) {
		if (increment && this.avatar!.mouth < properties.mouth.default.length - 1) {
			this.avatar!.mouth++;
		} else if (!increment && this.avatar!.mouth > 0) {
			this.avatar!.mouth--;
		} else if (increment && this.avatar!.mouth == properties.mouth.default.length - 1) {
			this.avatar!.mouth = 0;
		} else if (!increment && this.avatar!.mouth == 0) {
			this.avatar!.mouth = properties.mouth.default.length - 1;
		}
		this.updateSvg();
	}

	changeSkin() {
		this.avatar!.skinColor = this.skin.replace('#', '');
		this.updateSvg();
	}

	changeHairColor() {
		this.avatar!.hairColor = this.hairColor.replace('#', '');
		this.updateSvg();
	}

	updateSvg() {
		// this.avatar.image = createSvg(this.avatar);
		this.avatar = { ...this.avatar!, image: createSvg(this.avatar!) };
	}

	randomize() {
		this.avatar = getRandomAvatar(this.avatar);
		this.hairColor = '#' + this.avatar.hairColor;
		this.skin = '#' + this.avatar.skinColor;
	}

	randomizeBg() {
		this.avatar = { ...this.avatar!, boardConf: getRandomBackgroundBoard() };
	}
}
