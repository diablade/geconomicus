import { afterAll, beforeAll, describe, expect, test } from '@jest/globals';
import request from 'supertest';
import app from '../src/app';
import db from '#configTest/database';
import EventModel from '../src/event/event.model.js';
import GameStateModel from '../src/gameState/game.state.model.js';
import EventService from '../src/event/event.service.js';
import GameStateManager from '../src/gameState/managers/GameStateManager.js';

const agent = request.agent(app);

beforeAll(async () => await db.connect());
afterAll(async () => {
	await db.clear();
	await db.close();
});

describe('SESSION DELETE WHILE A GAME IS STILL WORKING', () => {
	test('events flushed by a queued game job are deleted with the session', async () => {
		const session = await agent.post('/session/create').send({ name: 'race', animator: 'a', location: 'l' });
		const sessionId = session.body._id;
		const rule = await agent.post('/rules/create').send({ sessionId, rules: { typeMoney: 'debt' } });
		await agent.post('/session/start').send({ sessionId });
		const created = await agent.post('/game-state/create').send({ sessionId, ruleIdx: rule.body.idx });
		const gameStateId = created.body.gameStateId;
		expect(gameStateId).toBeTruthy();

		const slowJob = GameStateManager.withQueue(gameStateId, async () => {
			await new Promise((resolve) => setTimeout(resolve, 100));
			await EventService.postMany([{ typeEvent: 'late', sessionId, gameStateId }], gameStateId);
		});

		const deleted = await agent.post('/session/delete').send({ sessionId, password: 'admin' });
		await slowJob;

		expect(deleted.status).toBe(200);
		expect(await GameStateModel.countDocuments({ sessionId })).toBe(0);
		expect(await EventModel.countDocuments({ sessionId })).toBe(0);
	});
});
