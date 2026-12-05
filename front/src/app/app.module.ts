import { NgModule, isDevMode } from '@angular/core';
import { BrowserModule } from '@angular/platform-browser';
import { AppComponent } from './app.component';
import { BrowserAnimationsModule } from '@angular/platform-browser/animations';
import { PlayerBoardComponent } from './player-board/player-board.component';
import { MasterBoardComponent } from './master-board/master-board.component';
import { CreateSessionDialog, HomeComponent, InstallAppDialog } from './home/home.component';
import { AppRoutingModule } from './app-routing.module';
import { MatRadioModule } from '@angular/material/radio';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DEFAULT_OPTIONS, MatDialogConfig, MatDialogModule } from '@angular/material/dialog';
import { MatInputModule } from '@angular/material/input';
import { FormsModule } from '@angular/forms';
import { HTTP_INTERCEPTORS, HttpClientModule, HttpClient } from '@angular/common/http';
import { MatSnackBarModule } from '@angular/material/snack-bar';
import { JoinComponent } from './join/join.component';
import { MatIconModule } from '@angular/material/icon';
import { AvatarSettingsComponent } from './avatar-settings/avatar-settings.component';
import { NgxColorsModule } from 'ngx-colors';
import { CardComponent } from './components/card/card.component';
import { NgOptimizedImage } from '@angular/common';
import { MatBadgeModule } from '@angular/material/badge';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { FontAwesomeModule } from '@fortawesome/angular-fontawesome';
import { LoadingComponent } from './components/loading/loading.component';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { HttpRequestInterceptor } from './services/http-request-interceptor.service';
import { MatSelectModule } from '@angular/material/select';
import { InformationDialogComponent } from './dialogs/information-dialog/information-dialog.component';
import { ResultsComponent } from './results/results.component';
import { VersionComponent } from './components/version/version.component';
import { EventsComponent } from './events/events.component';
import { NgChartsModule } from 'ng2-charts';
import { GameOptionsDialogComponent } from './dialogs/game-options-dialog/game-options-dialog.component';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatTooltipModule } from '@angular/material/tooltip';
import { NgxKjuaComponent } from './qrcodeTool/ngx-kjua.component';
import 'hammerjs';
import 'chartjs-plugin-zoom';
import { ScannerQrCode } from './dialogs/scanner-qr-code/scanner-qr-code.component';
import { MatListModule } from '@angular/material/list';
import { MatMenuModule } from '@angular/material/menu';
import { HistoryGamesComponent } from './history-games/history-games.component';
import { SurveyComponent } from './survey/survey.component';
import { MatSliderModule } from '@angular/material/slider';
import { MatChipsModule } from '@angular/material/chips';
import { ContractDialogComponent } from './dialogs/contract-dialog/contract-dialog.component';
import { FreeMoneyDialogComponent } from './dialogs/free-money-dialog/free-money-dialog.component';
import { CreditComponent } from './components/credit/credit.component';
import { CreditChipComponent } from './components/credit-chip/credit-chip.component';
import { ConfirmDialogComponent } from './dialogs/confirm-dialog/confirm-dialog.component';
import { AddGameDialogComponent } from './dialogs/add-game-dialog/add-game-dialog.component';
import { BtnTimerAutoClickComponent } from './components/btn-timer-auto-click/btn-timer-auto-click.component';
import { MatExpansionModule } from '@angular/material/expansion';
import { CdkMenuTrigger } from '@angular/cdk/menu';
import { SeizureDialogComponent } from './dialogs/seizure-dialog/seizure-dialog.component';
import { DragDropModule } from '@angular/cdk/drag-drop';
import { ActionDialogComponent } from './dialogs/action-dialog/action-dialog.component';
import { ServiceWorkerModule } from '@angular/service-worker';
import { LOAD_WASM, NgxScannerQrcodeModule } from 'ngx-scanner-qrcode';
import { ShortcodeDialogComponent } from './dialogs/shortcode-dialog/shortcode-dialog.component';
import { MasterAdminComponent } from './master-admin/master-admin.component';
import { TranslateModule, TranslateLoader } from '@ngx-translate/core';
import { TranslateHttpLoader } from '@ngx-translate/http-loader';
import { LanguageBtnComponent } from './components/language-btn/language-btn.component';
import { GameInfosDialog, NoticeBtnComponent } from './components/notice-btn/notice-btn.component';
import { TutorialBtnComponent } from './components/tutorial-btn/tutorial-btn.component';
import { I18nService } from './services/i18n.service';
import { TitleStrategy } from '@angular/router';
import { TabTitleStrategy } from './services/tab-title.strategy';
import { ModuleWealthDistribComponent } from './components/module-wealth-distrib/module-wealth-distrib.component';
import { ModuleGalileoComponent } from './components/module-galileo/module-galileo.component';
import { ModuleFiscaliteComponent } from './components/module-fiscalite/module-fiscalite.component';
import { PedagoDialogComponent } from './dialogs/pedago-dialog/pedago-dialog.component';
import { PedagoBtnComponent } from './components/pedago-btn/pedago-btn.component';
import { MatCardModule } from '@angular/material/card';
import { ContributionsComponent } from './components/contributions/contributions.component';
import { TaskListBtnComponent, AnimatorTaskListDialog } from './components/tasklist-btn/tasklist-btn.component';
import { JoinShortDialogComponent } from './dialogs/join-short-dialog/join-short-dialog.component';
import { ResumeSessionPromptComponent } from './dialogs/resume-session-prompt/resume-session-prompt.component';
import { ItemComponent } from './components/item/item.component';
import { SquareZoneComponent } from './components/square-zone/square-zone.component';
import { LobbyMasterComponent } from './lobby-master/lobby-master.component';
import { LobbyPlayerComponent } from './lobby-player/lobby-player.component';
import { TutorialDialogComponent } from './dialogs/tutorial-dialog/tutorial-dialog.component';
import { ReJoinQrDialogComponent } from './dialogs/re-join-qr-dialog/re-join-qr-dialog.component';
import { AssistModeDialogComponent } from './dialogs/assist-mode-dialog/assist-mode-dialog.component';
import { AvatarComponent } from './components/avatar/avatar.component';
import { SessionEditDialogComponent } from './dialogs/session-edit/session-edit-dialog.component';
import { ThemePreviewComponent } from './components/theme-preview/theme-preview.component';
import { CoinComponent } from './components/coin/coin.component';
import { PopEffectDirective } from './components/pop-effect/pop-effect.directive';
import { BulleComponent } from './components/bulle/bulle.component';
import { OnlineStatusComponent } from './components/online-status/online-status.component';
import { GameControlsComponent } from './components/game-controls/game-controls.component';
import { TableBoardComponent } from './table-board/table-board.component';
import { EventsV2Component } from './events-v2/events-v2.component';
import { SessionResultsCompareComponent } from './session-results-compare/session-results-compare.component';
import { SurveysComponent } from './surveys/surveys.component';
import { ToolsComponent } from './tools/tools.component';
import { AdminComponent } from './admin/admin.component';
import { ToolsExplainComponent } from './tools/tools-explain.component';
import { CardsComponent } from './cards/cards.component';
import { OverlayModule } from '@angular/cdk/overlay';
import { OverlayComponent } from './components/overlay/overlay.component';
import { PrisonComponent } from './components/prison/prison.component';
import { FakePlayerPanelComponent } from './fake/fake-player-panel.component';

// required for AOT compilation
export function HttpLoaderFactory(http: HttpClient): TranslateHttpLoader {
	return new TranslateHttpLoader(http, './assets/i18n/', '.json');
}

// Necessary to solve the problem of losing internet connection
LOAD_WASM().subscribe();

@NgModule({
	declarations: [
		AppComponent,
		PlayerBoardComponent,
		MasterBoardComponent,
		HomeComponent,
		JoinComponent,
		AvatarSettingsComponent,
		CardComponent,
		LoadingComponent,
		ResultsComponent,
		VersionComponent,
		EventsComponent,
		CreateSessionDialog,
		InstallAppDialog,
		GameInfosDialog,
		GameOptionsDialogComponent,
		SessionEditDialogComponent,
		ThemePreviewComponent,
		InformationDialogComponent,
		NgxKjuaComponent,
		ScannerQrCode,
		HistoryGamesComponent,
		SurveyComponent,
		ContractDialogComponent,
		FreeMoneyDialogComponent,
		CreditComponent,
		CreditChipComponent,
		ConfirmDialogComponent,
		AddGameDialogComponent,
		BtnTimerAutoClickComponent,
		SeizureDialogComponent,
		ActionDialogComponent,
		ShortcodeDialogComponent,
		AssistModeDialogComponent,
		MasterAdminComponent,
		LanguageBtnComponent,
		NoticeBtnComponent,
		TutorialBtnComponent,
		ContributionsComponent,
		ModuleWealthDistribComponent,
		ModuleGalileoComponent,
		ModuleFiscaliteComponent,
		PedagoDialogComponent,
		PedagoBtnComponent,
		TaskListBtnComponent,
		AnimatorTaskListDialog,
		JoinShortDialogComponent,
		ResumeSessionPromptComponent,
		ItemComponent,
		SquareZoneComponent,
		LobbyMasterComponent,
		LobbyPlayerComponent,
		TutorialDialogComponent,
		ReJoinQrDialogComponent,
		AvatarComponent,
		CoinComponent,
		PopEffectDirective,
		BulleComponent,
		OnlineStatusComponent,
		GameControlsComponent,
		TableBoardComponent,
        EventsV2Component,
        SessionResultsCompareComponent,
        SurveysComponent,
        ToolsComponent,
        AdminComponent,
        ToolsExplainComponent,
		CardsComponent,
		OverlayComponent,
		PrisonComponent,
		FakePlayerPanelComponent,
	],
	imports: [
		HttpClientModule,
		BrowserModule,
		BrowserAnimationsModule,
		AppRoutingModule,
		MatRadioModule,
		MatButtonModule,
		MatDialogModule,
		MatIconModule,
		MatSnackBarModule,
		MatInputModule,
		FormsModule,
		NgxColorsModule,
		NgOptimizedImage,
		MatBadgeModule,
		MatSlideToggleModule,
		FontAwesomeModule,
		MatProgressSpinnerModule,
		MatSelectModule,
		NgChartsModule,
		MatCheckboxModule,
		MatTooltipModule,
		MatListModule,
		MatMenuModule,
		MatSliderModule,
		MatChipsModule,
		MatCardModule,
		MatExpansionModule,
		CdkMenuTrigger,
        OverlayModule,
		DragDropModule,
		NgxScannerQrcodeModule,
		TranslateModule,
		TranslateModule.forRoot({
			loader: {
				provide: TranslateLoader,
				useFactory: HttpLoaderFactory,
				deps: [HttpClient],
			},
		}),
		ServiceWorkerModule.register('ngsw-worker.js', {
			enabled: !isDevMode(),
			// Register the ServiceWorker as soon as the application is stable
			// or after 30 seconds (whichever comes first).
			registrationStrategy: 'registerWhenStable:30000',
		}),
	],
	providers: [
		{ provide: HTTP_INTERCEPTORS, useClass: HttpRequestInterceptor, multi: true },
		I18nService,
		{ provide: TitleStrategy, useClass: TabTitleStrategy },
		{ provide: MAT_DIALOG_DEFAULT_OPTIONS, useValue: { ...new MatDialogConfig(), maxWidth: '96vw' } },
	],
	bootstrap: [AppComponent],
})
export class AppModule {}
