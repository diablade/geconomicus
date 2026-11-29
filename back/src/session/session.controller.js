import env from '#config/env';
import log from '#config/log';
import socket from '#config/socket';
import { IO, DB_EVENTS, PLAYER_TYPE, ROOMS, GAME_STATUS } from '@geco/shared';

import SessionService from './session.service.js';
import RulesService from './rules/rules.service.js';
import EventService from '../event/event.service.js';
import SurveyService from '../survey/survey.service.js';
import GameStateService from '../gameState/services/game.state.service.js';
import bcrypt from 'bcrypt';

const SessionController = {};

SessionController.getById = async (req, res, next) => {
	try {
		const session = await SessionService.getById(req.params.sessionId, true);
		return res.status(200).json(session);
	} catch (err) {
		log.error(`Session get by id error: `, err);
		return res.status(500).json({
			message: 'ERROR.GET_BY_ID',
		});
	}
};
SessionController.getByShortId = async (req, res, next) => {
	try {
		const session = await SessionService.getByShortId(req.params.shortId);
		return res.status(200).json(session);
	} catch (err) {
		log.error(`Session get by short id error: `, err);
		return res.status(500).json({
			message: 'ERROR.GET_BY_SHORT_ID',
		});
	}
};
SessionController.create = async (req, res, next) => {
	try {
		const session = await SessionService.create(req.body);
		return res.status(200).json(session);
	} catch (err) {
		log.error(`Session creation error: `, err);
		return res.status(500).json({
			message: 'ERROR.CREATE',
		});
	}
};
SessionController.start = async (req, res, next) => {
	try {
		const sessionUpdated = await SessionService.start(req.body.sessionId);
		await EventService.postNow(DB_EVENTS.SESSION_STARTED, sessionUpdated._id, null, PLAYER_TYPE.MASTER, '-', {
			gamesRules_idx: sessionUpdated.gamesRules,
		}); //.map(rule => rule.idx)}
		socket.emitAckTo(ROOMS.session(req.body.sessionId), IO.SESSION.STARTED, {
			gamesRules: sessionUpdated.gamesRules,
		});
		return res.status(200).json(sessionUpdated);
	} catch (err) {
		log.error(`[SessionControler] start error:`, err);
		return res.status(500).json({ message: 'ERROR.START' });
	}
};
/** Reopens a started session so new avatars can join again. */
SessionController.reopen = async (req, res, next) => {
	try {
		const sessionUpdated = await SessionService.reopen(req.body.sessionId);
		socket.emitTo(ROOMS.session(req.body.sessionId), IO.SESSION.UPDATED, {
			_id: sessionUpdated._id,
			name: sessionUpdated.name,
			animator: sessionUpdated.animator,
			status: sessionUpdated.status,
			theme: sessionUpdated.theme,
		});
		return res.status(200).json(sessionUpdated);
	} catch (err) {
		log.error(`[SessionController] reopen error:`, err);
		return res.status(500).json({ message: 'ERROR.REOPEN' });
	}
};
SessionController.update = async (req, res, next) => {
	try {
		const sessionUpdated = await SessionService.update(req.body.sessionId, req.body.updates);
		const sessionLight = {
			_id: sessionUpdated._id,
			name: sessionUpdated.name,
			animator: sessionUpdated.animator,
			status: sessionUpdated.status,
			theme: sessionUpdated.theme,
		};
		log.info(`[SessionController] updated: ${sessionLight._id}`);
		socket.emitTo(req.body.sessionId, IO.SESSION.UPDATED, sessionLight);
		return res.status(200).json(sessionUpdated);
	} catch (err) {
		log.error(`[SessionController] update error:`, err);
		return res.status(500).json({
			message: 'ERROR.UPDATE',
		});
	}
};
SessionController.getAll = async (req, res, next) => {
	try {
		//TODO pagination  one day and with filters in req
		const sessions = await SessionService.getAll();
		return res.status(200).json(sessions);
	} catch (err) {
		log.error(`[SessionController] get all sessions error: `, err);
		return res.status(500).json({
			message: 'ERROR.GET_ALL',
		});
	}
};
/** Delete a session after its games, events and surveys, so a failure midway leaves the session in place and a retry finishes the job. */
SessionController.delete = async (req, res, next) => {
	try {
		//todo rules manager to delete all rules associated
		const password = req.body.password;
		const sessionId = req.body.sessionId;
		if (
			(env.geco_environment === 'production' && bcrypt.compareSync(password, env.admin_password)) ||
			(env.geco_environment !== 'production' && password === 'admin')
		) {
			await GameStateService.removeAllBySessionId(sessionId);
			await EventService.removeAllBySessionId(sessionId);
			await SurveyService.removeAllBySessionId(sessionId);
			const deletedSession = await SessionService.delete(sessionId);
			return res.status(200).json(deletedSession);
		} else {
			return res.status(500).json({
				message: 'ERROR.SESSION_REMOVE_BY_ID',
			});
		}
	} catch (err) {
		log.error(`[SessionController] try remove session with error:`, err);
		return res.status(500).json({
			message: 'ERROR.SESSION_REMOVE_BY_ID',
		});
	}
};

/** Delete one game of a session with its events and surveys, and free its rule slot. */
SessionController.killGame = async (req, res, next) => {
	try {
		const { sessionId, ruleIdx, gameStateId } = req.body;
		await RulesService.update(sessionId, ruleIdx, { gameStateId: null });
		await GameStateService.delete(gameStateId);
		await EventService.removeAllByGameStateId(gameStateId);
		await SurveyService.removeAllByGameStateId(gameStateId);
		let response = {
			gameStateId: gameStateId,
			ruleStatus: GAME_STATUS.NONE,
			ruleIdx: ruleIdx,
		};
		// The session room (both boards' publicChannel) already delivers this to master + table. ADR-0008.
		socket.emitAckTo(ROOMS.session(sessionId), IO.GAME.DELETED, response);
		return res.status(200).json(response);
	} catch (err) {
		log.error(`[SessionController] Session kill game error:`, err);
		return res.status(500).json({
			message: 'ERROR.KILL_GAME',
		});
	}
};

export default SessionController;
