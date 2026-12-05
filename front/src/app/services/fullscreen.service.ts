import { Injectable } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class FullscreenService {
	enforced = false;
	private leftByButton = false;

	/** Puts the page back in fullscreen on the next tap, since browsers only allow it from a user gesture, unless the player left it with the button. */
	private readonly enterOnTap = () => {
		if (!this.active && !this.leftByButton) this.enter();
	};

	get supported(): boolean {
		const element = document.documentElement as any;
		return !!(
			element.requestFullscreen ||
			element.webkitRequestFullscreen ||
			element.mozRequestFullScreen ||
			element.msRequestFullscreen
		);
	}

	/** True in an iPhone browser tab, where fullscreen is only reachable by launching the game from the Home Screen. */
	get needsHomeScreen(): boolean {
		return !this.supported && /iPhone|iPad|iPod/.test(navigator.userAgent) && !(navigator as any).standalone;
	}

	get active(): boolean {
		const doc = document as any;
		return !!(
			doc.fullscreenElement ||
			doc.webkitFullscreenElement ||
			doc.mozFullScreenElement ||
			doc.msFullscreenElement
		);
	}

	/** Enters or leaves fullscreen; leaving this way also stops the session from forcing it back until the player re-enters. */
	toggle(): void {
		this.leftByButton = this.active;
		if (this.active) {
			this.exit();
		} else {
			this.enter();
		}
	}

	/** Keeps the page in fullscreen from the player's next tap on, or stops doing so. */
	enforce(enabled: boolean): void {
		if (enabled === this.enforced || !this.supported) return;
		this.enforced = enabled;
		if (enabled) {
			document.addEventListener('click', this.enterOnTap, true);
		} else {
			document.removeEventListener('click', this.enterOnTap, true);
		}
	}

	private enter(): void {
		const element = document.documentElement as any;
		const request =
			element.requestFullscreen ||
			element.webkitRequestFullscreen ||
			element.mozRequestFullScreen ||
			element.msRequestFullscreen;
		Promise.resolve(request?.call(element)).catch(() => undefined);
	}

	private exit(): void {
		const doc = document as any;
		const cancel = doc.exitFullscreen || doc.webkitExitFullscreen || doc.mozCancelFullScreen || doc.msExitFullscreen;
		cancel?.call(doc);
	}
}
