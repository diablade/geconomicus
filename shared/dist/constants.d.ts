export declare const GAME_TYPE: {
    readonly JUNE: "june";
    readonly DEBT: "debt";
};
export type GameType = (typeof GAME_TYPE)[keyof typeof GAME_TYPE];
export declare const PLAYER_TYPE: {
    readonly MASTER: "master";
    readonly BANK: "bank";
    readonly TABLE: "table";
    readonly RESULTS: "results";
    readonly AVATAR: "avatar";
};
export type PlayerType = (typeof PLAYER_TYPE)[keyof typeof PLAYER_TYPE];
export declare const PLAYER_STATUS: {
    readonly ALIVE: "alive";
    readonly DEAD: "dead";
    readonly PRISON: "prison";
    readonly REMIND_DEAD: "remind-dead";
};
export type PlayerStatus = (typeof PLAYER_STATUS)[keyof typeof PLAYER_STATUS];
export declare const SESSION_STATUS: {
    readonly OPEN: "open";
    readonly IN_PROGRESS: "in_progress";
    readonly PAUSED: "paused";
    readonly ENDED: "ended";
};
export type SessionStatus = (typeof SESSION_STATUS)[keyof typeof SESSION_STATUS];
export declare const GAME_STATUS: {
    readonly NONE: "none";
    readonly CREATED: "created";
    readonly INITIALIZED: "initialized";
    readonly PLAYING: "playing";
    readonly PAUSED: "paused";
    readonly STOPPED: "stopped";
};
export type GameStatus = (typeof GAME_STATUS)[keyof typeof GAME_STATUS];
export declare const CREDIT_STATUS: {
    readonly PAY_INTEREST: "credit-pay-interest";
    readonly SEIZURE: "seizure";
    readonly DECOTE: "decote";
    readonly FEES: "fees";
    readonly IDLE: "idle";
    readonly PAUSED: "paused";
    readonly RUNNING: "running";
    readonly REQUESTING: "requesting";
    readonly FAULT: "fault";
    readonly CANCELED: "canceled";
    readonly DONE: "credit-done";
};
export type CreditStatus = (typeof CREDIT_STATUS)[keyof typeof CREDIT_STATUS];
export declare const SEIZURE_TYPE: {
    readonly DECOTE: "decote";
    readonly FEES: "fees";
};
export type SeizureType = (typeof SEIZURE_TYPE)[keyof typeof SEIZURE_TYPE];
export declare const BANK_PROFILE: {
    readonly NORMAL: "normal";
    readonly AGGRESSIVE: "aggressive";
    readonly CUSTOM: "custom";
};
export type BankProfile = (typeof BANK_PROFILE)[keyof typeof BANK_PROFILE];
export interface RateTier {
    threshold: number;
    amount: number;
    interest: number;
    allowDouble: boolean;
}
export declare const RATE_SCHEDULE_PRESETS: Record<'normal' | 'aggressive', RateTier[]>;
export declare const CREDIT_ORIGIN: {
    readonly ANIMATOR: "animator";
    readonly FIRST_QUESTION: "first-question";
    readonly PLAYER_REQUEST: "player-request";
};
export type CreditOrigin = (typeof CREDIT_ORIGIN)[keyof typeof CREDIT_ORIGIN];
export declare const CREDIT_QUESTION_ANSWER: {
    readonly PENDING: "pending";
    readonly ACCEPT_SINGLE: "accept-single";
    readonly ACCEPT_DOUBLE: "accept-double";
    readonly DECLINE: "decline";
    readonly NO_ANSWER: "no-answer";
};
export type CreditQuestionAnswer = (typeof CREDIT_QUESTION_ANSWER)[keyof typeof CREDIT_QUESTION_ANSWER];
export declare const ASSIST_MODE: {
    readonly COEXIST: "coexist";
    readonly TAKEOVER: "takeover";
    readonly KICK: "kick";
};
export type AssistMode = (typeof ASSIST_MODE)[keyof typeof ASSIST_MODE];
export declare const KICK_REASON: {
    readonly ANOTHER_CONNECTION: "another_connection";
    readonly KICKED_BY_ANIMATOR: "kicked_by_animator";
    readonly RETAKEN: "retaken";
};
export type KickReason = (typeof KICK_REASON)[keyof typeof KICK_REASON];
export declare const IO: {
    readonly SESSION: {
        readonly STARTED: "ss";
        readonly UPDATED: "su";
        readonly NEW_RULES: "snr";
        readonly UPDATED_RULES: "sur";
        readonly DELETED_RULES: "sdr";
        readonly GAME_STATE_CREATED: "sgsc";
        readonly NEW_FEEDBACK: "snf";
    };
    readonly AVATAR: {
        readonly NEW: "an";
        readonly UPDATED: "au";
        readonly DELETED: "ad";
        readonly SURVEY_REDO: "asr";
    };
    readonly GAME: {
        readonly CREATED: "gc";
        readonly INIT: "gi";
        readonly CURRENT_DU: "gcdu";
        readonly FIRST_DU: "gfd";
        readonly STARTED: "gsta";
        readonly PAUSED: "gpa";
        readonly RESUMED: "gres";
        readonly STOPPED: "gsto";
        readonly RESET: "reset";
        readonly DEATH_IS_COMING: "dic";
        readonly DELETED: "gdel";
        readonly RECOVERY: "grec";
    };
    readonly PLAYER: {
        readonly INIT: "pi";
        readonly JOINED: "pj";
        readonly DIED: "pd";
        readonly REINCARNATED: "preinc";
        readonly FEEDBACK: "pf";
        readonly PROD_DISCARDS: "ppd";
        readonly PROD_DRAW_CARDS: "ppdc";
        readonly PRISON_ENDED: "ppe";
        readonly PROGRESS_PRISON: "ppp";
        readonly TRANSACTION_DONE: "td";
        readonly DISTRIB_DU: "du";
        readonly CONNECTED: "pc";
        readonly DISCONNECTED: "pdc";
        readonly CONNECTIONS_SNAPSHOT: "pcs";
        readonly ACTION_DONE: "pad";
        readonly ACTION_ROBBED: "par";
        readonly ACTION_BROADCAST: "pab";
        readonly ACTION_TOKENS_UPDATED: "patu";
        readonly STATE_SYNC: "pss";
        readonly TAKEN_OVER: "pto";
        readonly RETAKE: "prt";
    };
    readonly CREDIT: {
        readonly NEW: "cn";
        readonly FREE_MONEY: "cfm";
        readonly STARTED: "cs";
        readonly PROGRESS: "cp";
        readonly FAULT: "cf";
        readonly DONE: "cdone";
        readonly CANCELED: "ccan";
        readonly REQUEST: "creq";
        readonly SEIZURE: "csq";
        readonly EXTENDED: "cext";
        readonly RATE: "crate";
        readonly REFUSED: "cref";
        readonly QUESTION: "cq";
        readonly QUESTION_ANSWERED: "cqa";
    };
    readonly SHORT_CODE: {
        readonly EMIT: "sce";
        readonly CONFIRMED: "scc";
        readonly BROADCAST: "scb";
    };
    readonly TIMER_LEFT: "tl";
    readonly TRANSACTION_DONE: "td";
    readonly DECKS_STATE_SYNC: "dss";
    readonly REFRESH_FORCE: "rf";
    readonly INFO: "i";
    readonly EVENT: "ev";
};
export type IoSession = (typeof IO.SESSION)[keyof typeof IO.SESSION];
export type IoAvatar = (typeof IO.AVATAR)[keyof typeof IO.AVATAR];
export type IoGame = (typeof IO.GAME)[keyof typeof IO.GAME];
export type IoPlayer = (typeof IO.PLAYER)[keyof typeof IO.PLAYER];
export type IoCredit = (typeof IO.CREDIT)[keyof typeof IO.CREDIT];
export type IoShortCode = (typeof IO.SHORT_CODE)[keyof typeof IO.SHORT_CODE];
export declare const DB_EVENTS: {
    readonly SESSION_STARTED: "session-started";
    readonly SESSION_ENDED: "session-ended";
    readonly GAME_CREATED: "game-created";
    readonly GAME_INIT: "game-init";
    readonly GAME_STARTED: "game-started";
    readonly GAME_PAUSED: "game-paused";
    readonly GAME_RESUMED: "game-resumed";
    readonly GAME_ENDED: "game-ended";
    readonly DISTRIB_DU: "distrib-du";
    readonly FIRST_DU: "first-du";
    readonly TRANSACTION: "transaction";
    readonly PLAYER_BIRTH: "player-birth";
    readonly PLAYER_INIT: "player-init";
    readonly PLAYER_JOINED: "player-joined";
    readonly PLAYER_DIED: "player-died";
    readonly PLAYER_DIED_WITH_SEIZURE: "player-died-with-seizure";
    readonly PRODUCTION: "production";
    readonly FREE_MONEY: "free-money";
    readonly CREDIT_NEW: "credit-new";
    readonly CREDIT_REQUEST: "credit-request";
    readonly CREDIT_EXTENDED: "credit-extended";
    readonly CREDIT_SETTLED: "credit-settled";
    readonly CREDIT_FAULT: "credit-fault";
    readonly CREDIT_CANCELED: "credit-canceled";
    readonly CREDIT_SEIZURE: "credit-seizure";
    readonly CREDIT_QUESTION_ASKED: "credit-question-asked";
    readonly CREDIT_QUESTION_ANSWERED: "credit-question-answered";
    readonly CREDIT_REFUSED: "credit-refused";
    readonly PRISON: "prison";
    readonly PRISON_ENDED: "prison-ended";
    readonly ACTION_GIVE: "action-give";
    readonly ACTION_STEAL: "action-steal";
    readonly ACTION_SILENT_STEAL: "action-silent-steal";
    readonly ACTION_ASSOCIATION: "action-association";
    readonly ACTION_WAR: "action-war";
    readonly ACTION_ONG: "action-ong";
};
export type DbEvent = (typeof DB_EVENTS)[keyof typeof DB_EVENTS];
/** The event types that mean a Life ended. Match against this, never against one type. */
export declare const DEATH_EVENT_TYPES: readonly string[];
/** True when the event marks the end of a Life, whichever of the two forms it took. */
export declare function isDeathEvent(typeEvent: string): boolean;
export declare const ROOMS: {
    session: (sessionId: string) => string;
    lobbyMaster: (sessionId: string) => string;
    lobbyAvatar: (sessionId: string, avatarIdx: number) => string;
    gameState: (gameStateId: string) => string;
    gameStateMaster: (gameStateId: string) => string;
    gameStateTable: (gameStateId: string) => string;
    gameStateEvents: (gameStateId: string) => string;
    playerState: (gameStateId: string, playerIdx: number) => string;
};
export type Rooms = (typeof ROOMS)[keyof typeof ROOMS];
export declare const LK_KEYS: {
    readonly PLAYERS: "playersLK";
    readonly MASS_MONETARY: "massMonetaryLK";
    readonly DU: "duLK";
    readonly ALIVE_COUNT: "aliveCountLK";
    readonly BANK_INTEREST_EARNED: "bankInterestEarnedLK";
    readonly BANK_MONEY_LOST: "bankMoneyLostLK";
    readonly BANK_MONEY_DESTROYED: "bankMoneyDestroyedLK";
    readonly BANK_GOODS_EARNED: "bankGoodsEarnedLK";
};
export type LkKey = (typeof LK_KEYS)[keyof typeof LK_KEYS];
export declare const EVENT_LK_CONTRACT: Record<string, readonly LkKey[]>;
export declare const EVENT_LK_EXEMPT: readonly string[];
export declare const SURVEY_NO_ANSWER = "na";
export declare const SURVEY_PROFILE: {
    readonly ageRange: readonly ["under_18", "18_24", "25_34", "35_49", "50_64", "65_plus", "na"];
    readonly gender: readonly ["woman", "man", "other", "na"];
    readonly occupation: readonly ["farmer", "craftsman", "executive", "intermediate", "employee", "worker", "retired", "student", "unemployed", "na"];
    readonly playedBefore: readonly ["no", "yes"];
    readonly economicsLevel: readonly ["none", "some", "expert", "na"];
};
export type SurveyProfileField = keyof typeof SURVEY_PROFILE;
