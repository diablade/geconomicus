import { afterAll, beforeAll, describe, expect, test } from '@jest/globals';
import request from 'supertest';
import mongoose from 'mongoose';
import app from '../src/app';
import db from '#configTest/database';
import SessionModel from '../src/session/session.model.js';
import EventModel from '../src/event/event.model.js';
import SurveyModel from '../src/survey/survey.model.js';
import GameStateModel from '../src/gameState/game.state.model.js';
import { signAdminToken, verifyAdminToken } from '../src/misc/token.service.js';

const agent = request.agent(app);
const ADMIN = { Authorization: `Bearer ${signAdminToken()}` };

/** Insert a session with one game, one event and one survey linked to it. */
const seedSession = async (name, sessionId = new mongoose.Types.ObjectId()) => {
	if (name) await SessionModel.create({ _id: sessionId, name, shortId: name.slice(0, 4) });
	const gameStateId = new mongoose.Types.ObjectId();
	await GameStateModel.collection.insertOne({ _id: gameStateId, sessionId, typeMoney: 'debt', ruleIdx: 1 });
	await EventModel.collection.insertOne({ typeEvent: 'x', sessionId, gameStateId, at: new Date() });
	await SurveyModel.collection.insertOne({ sessionId: sessionId.toString(), gameStateId: gameStateId.toString(), avatarIdx: 1 });
	return sessionId;
};

beforeAll(async () => await db.connect());
afterAll(async () => {
	await db.clear();
	await db.close();
});

describe('ADMIN', () => {
	test('issues a token only for the admin password, and every action requires it', async () => {
		expect((await agent.post('/admin/login').send({ password: 'nope' })).status).toBe(401);
		const login = await agent.post('/admin/login').send({ password: 'admin' });
		expect(login.status).toBe(200);
		expect(verifyAdminToken(login.body.token)).toBe(true);

		for (const [method, url] of [
			['post', '/admin/export'],
			['post', '/admin/import'],
			['post', '/admin/clean'],
			['post', '/admin/session/delete'],
			['put', '/admin/session/dev-mode'],
		]) {
			expect((await agent[method](url)).status).toBe(401);
			expect((await agent[method](url).set('Authorization', 'Bearer x.y.z')).status).toBe(401);
		}
	});

	test('rejects tampered, foreign-algorithm and expired tokens', () => {
		const [header, payload, signature] = signAdminToken().split('.');
		const claims = JSON.parse(Buffer.from(payload, 'base64url').toString());
		const forge = (changes) => Buffer.from(JSON.stringify({ ...claims, ...changes })).toString('base64url');
		const none = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url');

		expect(verifyAdminToken(`${header}.${forge({ exp: claims.exp + 999 })}.${signature}`)).toBe(false);
		expect(verifyAdminToken(`${none}.${payload}.`)).toBe(false);
		expect(verifyAdminToken(`${header}.${payload}.${signature}x`)).toBe(false);
		expect(verifyAdminToken(undefined)).toBe(false);
	});

	test('dev mode can be changed from both the session edit route and the admin route', async () => {
		const session = await SessionModel.create({ name: 'dev', shortId: 'devm' });
		const sessionId = session._id.toString();

		const edited = await agent.put('/session/update').send({ sessionId, updates: { devMode: true } });
		expect(edited.status).toBe(200);
		expect(edited.body.devMode).toBe(true);
		expect((await SessionModel.findById(sessionId)).devMode).toBe(true);

		const res = await agent.put('/admin/session/dev-mode').set(ADMIN).send({ sessionId, devMode: false });
		expect(res.status).toBe(200);
		expect((await SessionModel.findById(sessionId)).devMode).toBe(false);
	});

	test('exports one session and restores it with ObjectIds and Dates intact', async () => {
		const kept = await seedSession('kept');
		await seedSession('other');

		const exported = await agent
			.post('/admin/export')
			.set(ADMIN)
			.send({ sessionId: kept.toString(), collections: ['sessions', 'gameStates', 'events', 'surveys'] });
		expect(exported.status).toBe(200);
		const dump = JSON.parse(exported.text);
		expect(dump.sessions).toHaveLength(1);
		expect(dump.events).toHaveLength(1);
		expect(dump.surveys).toHaveLength(1);

		await SessionModel.deleteOne({ _id: kept });
		await EventModel.deleteMany({ sessionId: kept });

		const imported = await agent.post('/admin/import').set(ADMIN).set('Content-Type', 'text/plain').send(exported.text);
		expect(imported.status).toBe(200);
		expect(imported.body).toEqual({ sessions: 1, gameStates: 1, events: 1, surveys: 1 });
		const event = await EventModel.collection.findOne({ sessionId: kept });
		expect(event.at).toBeInstanceOf(Date);
		expect(await SessionModel.countDocuments({ _id: kept })).toBe(1);
	});

	test('rejects an import that is not a JSON object', async () => {
		const res = await agent.post('/admin/import').set(ADMIN).set('Content-Type', 'text/plain').send('not json');
		expect(res.status).toBe(400);
	});

	test('clean deletes only what belongs to missing sessions', async () => {
		await db.clear();
		const alive = await seedSession('alive');
		const ghost = await seedSession(null);

		const res = await agent.post('/admin/clean').set(ADMIN);
		expect(res.status).toBe(200);
		expect(res.body).toEqual({ gameStates: 1, events: 1, surveys: 1 });
		expect(await EventModel.countDocuments({ sessionId: ghost })).toBe(0);
		expect(await EventModel.countDocuments({ sessionId: alive })).toBe(1);
		expect(await SurveyModel.countDocuments({ sessionId: alive.toString() })).toBe(1);
		expect(await GameStateModel.countDocuments({ sessionId: alive })).toBe(1);
	});
});
