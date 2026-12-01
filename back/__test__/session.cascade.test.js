import { afterAll, beforeAll, describe, expect, test } from '@jest/globals';
import request from 'supertest';
import app from '../src/app';
import db from '#configTest/database';
import EventModel from '../src/event/event.model.js';
import SurveyModel from '../src/survey/survey.model.js';
import mongoose from 'mongoose';
import GameStateModel from '../src/gameState/game.state.model.js';
import EventService from '../src/event/event.service.js';
import GameStateManager from '../src/gameState/managers/GameStateManager.js';
import { signAdminToken } from '../src/misc/token.service.js';

const ADMIN_AUTH = { Authorization: `Bearer ${signAdminToken()}` };

const agent = request.agent(app);

/** Create a started session holding one created game. */
const createSessionWithGame = async (name) => {
	const session = await agent.post('/session/create').send({ name, animator: 'a', location: 'l' });
	const sessionId = session.body._id;
	const rule = await agent.post('/rules/create').send({ sessionId, rules: { typeMoney: 'debt' } });
	await agent.post('/session/start').send({ sessionId });
	const created = await agent.post('/game-state/create').send({ sessionId, ruleIdx: rule.body.idx });
	expect(created.body.gameStateId).toBeTruthy();
	return { sessionId, ruleIdx: rule.body.idx, gameStateId: created.body.gameStateId };
};

beforeAll(async () => await db.connect());
afterAll(async () => {
	await db.clear();
	await db.close();
});

describe('SESSION DELETE WHILE A GAME IS STILL WORKING', () => {
	test('events flushed by a queued game job are deleted with the session', async () => {
		const { sessionId, gameStateId } = await createSessionWithGame('race');

		const slowJob = GameStateManager.withQueue(gameStateId, async () => {
			await new Promise((resolve) => setTimeout(resolve, 100));
			await EventService.postMany([{ typeEvent: 'late', sessionId, gameStateId }], gameStateId);
		});

		const deleted = await agent.post('/admin/session/delete').set(ADMIN_AUTH).send({ sessionId });
		await slowJob;

		expect(deleted.status).toBe(200);
		expect(await GameStateModel.countDocuments({ sessionId })).toBe(0);
		expect(await EventModel.countDocuments({ sessionId })).toBe(0);
	});
});

describe('KILL GAME', () => {
	test('deletes the game with its events and surveys, and keeps those of other games', async () => {
		const { sessionId, ruleIdx, gameStateId } = await createSessionWithGame('kill');
		const otherGameStateId = new mongoose.Types.ObjectId().toString();
		await EventService.postMany(
			[
				{ typeEvent: 'mine', sessionId, gameStateId },
				{ typeEvent: 'other', sessionId, gameStateId: otherGameStateId },
			],
			gameStateId
		);
		await SurveyModel.collection.insertMany([
			{ sessionId, gameStateId, avatarIdx: '0' },
			{ sessionId, gameStateId: otherGameStateId, avatarIdx: '0' },
		]);

		const killed = await agent.post('/session/kill-game').send({ sessionId, ruleIdx, gameStateId });

		expect(killed.status).toBe(200);
		expect(await GameStateModel.findById(gameStateId)).toBeNull();
		expect(await EventModel.countDocuments({ gameStateId })).toBe(0);
		expect(await SurveyModel.countDocuments({ gameStateId })).toBe(0);
		expect(await EventModel.countDocuments({ gameStateId: otherGameStateId })).toBe(1);
		expect(await SurveyModel.countDocuments({ gameStateId: otherGameStateId })).toBe(1);
	});
});
