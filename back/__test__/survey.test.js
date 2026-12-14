import { jest, describe, test, expect, beforeAll, afterAll, beforeEach } from '@jest/globals';
import { GAME_TYPE, IO, ROOMS } from '@geco/shared';
import mongoose from 'mongoose';
import request from 'supertest';
import db from '#configTest/database';

/* ================= MOCK SOCKET (ESM SAFE) ================= */
const mockEmitTo = jest.fn();
const mockGetIo = jest.fn(() => ({
	to: jest.fn().mockReturnThis(),
	emit: jest.fn(),
}));

jest.unstable_mockModule('#config/socket', () => ({
	default: {
		initIo: jest.fn(),
		getIo: mockGetIo,
		emitTo: mockEmitTo, // Use the same mock reference
	},
}));

/* ================= IMPORTS AFTER MOCK ================= */
const { default: app } = await import('../src/app.js');
const { default: SessionModel } = await import('../src/session/session.model.js');

/* ================= SETUP ================= */
let sessionId = new mongoose.Types.ObjectId().toString();
let gameStateId1 = new mongoose.Types.ObjectId().toString();
let gameStateId2 = new mongoose.Types.ObjectId().toString();
let avatarId1 = 1;
let avatarId2 = 2;

const agent = request.agent(app);

/* ================= HOOKS ================= */
beforeAll(async () => {
	await db.connect();
});

beforeEach(() => {
	mockEmitTo.mockClear();
});

afterAll(async () => {
	await db.clear();
	await db.close();
	jest.clearAllMocks();
	agent.app?.close?.();
});

/* ================= TESTS ================= */
describe('SURVEY controller tests', () => {
	describe('SURVEY ADD FEEDBACKs', () => {
		test('should add feedback successfully on gameStateId1 avatar1', async () => {
			const res = await agent.post('/survey/feedback').send({
				sessionId,
				gameStateId: gameStateId1,
				avatarIdx: avatarId1,
			});
			expect(res.status).toBe(200);
			expect(res.body).toBeTruthy();
			expect(res.body._id).toBeTruthy();

			// socket emit called
			expect(mockEmitTo).toHaveBeenCalledTimes(1);
			expect(mockEmitTo).toHaveBeenCalledWith(
				ROOMS.gameState(gameStateId1),
				expect.stringContaining(IO.SESSION.NEW_FEEDBACK),
				expect.objectContaining({
					avatarIdx: avatarId1,
				})
			);
		});

		test('should add feedback successfully on gameStateId1 avatar2', async () => {
			const res = await agent.post('/survey/feedback').send({
				sessionId,
				gameStateId: gameStateId1,
				avatarIdx: avatarId2,
				depressedHappy: 1,
				individualCollective: 1,
				insatisfiedAccomplished: 1,
				greedyGenerous: 1,
				competitiveCooperative: 1,
				anxiousConfident: 1,
				agressiveAvenant: 1,
				irritableTolerant: 1,
				dependantAutonomous: 1,
				poorRich: 1,
			});
			expect(res.status).toBe(200);
			expect(res.body).toBeTruthy();
			expect(res.body._id).toBeTruthy();

			// socket emit called
			expect(mockEmitTo).toHaveBeenCalledTimes(1);
			expect(mockEmitTo).toHaveBeenCalledWith(
				ROOMS.gameState(gameStateId1),
				expect.stringContaining(IO.SESSION.NEW_FEEDBACK),
				expect.objectContaining({
					avatarIdx: avatarId2,
				})
			);
		});

		test('should add feedback successfully on gameStateId2 avatar1', async () => {
			const res = await agent.post('/survey/feedback').send({
				sessionId,
				gameStateId: gameStateId2,
				avatarIdx: avatarId1,
				depressedHappy: 2,
				individualCollective: 2,
				insatisfiedAccomplished: 2,
				greedyGenerous: 2,
				competitiveCooperative: 2,
				anxiousConfident: 2,
				agressiveAvenant: 2,
				irritableTolerant: 2,
				dependantAutonomous: 2,
				poorRich: 2,
			});
			expect(res.status).toBe(200);
			expect(res.body).toBeTruthy();
			expect(res.body._id).toBeTruthy();

			// socket emit called
			expect(mockEmitTo).toHaveBeenCalledTimes(1);
			expect(mockEmitTo).toHaveBeenCalledWith(
				ROOMS.gameState(gameStateId2),
				expect.stringContaining(IO.SESSION.NEW_FEEDBACK),
				expect.objectContaining({
					avatarIdx: avatarId1,
				})
			);
		});

		test('should add feedback successfully on gameStateId2 avatar2', async () => {
			const res = await agent.post('/survey/feedback').send({
				sessionId,
				gameStateId: gameStateId2,
				avatarIdx: avatarId2,
				depressedHappy: 3,
				individualCollective: 3,
				insatisfiedAccomplished: 3,
				greedyGenerous: 3,
				competitiveCooperative: 3,
				anxiousConfident: 3,
				agressiveAvenant: 3,
				irritableTolerant: 3,
				dependantAutonomous: 3,
				poorRich: 3,
			});
			expect(res.status).toBe(200);
			expect(res.body).toBeTruthy();
			expect(res.body._id).toBeTruthy();

			// socket emit appelé
			expect(mockEmitTo).toHaveBeenCalledTimes(1);
			expect(mockEmitTo).toHaveBeenCalledWith(
				ROOMS.gameState(gameStateId2),
				expect.stringContaining(IO.SESSION.NEW_FEEDBACK),
				expect.objectContaining({
					avatarIdx: avatarId2,
				})
			);
		});
	});
	describe('SURVEYS GET BY SessionId', () => {
		test('should get survey results by sessionId successfully', async () => {
			const res = await agent.get('/survey/session/' + sessionId).send();
			expect(res.status).toBe(200);
			expect(res.body).toBeTruthy();
			expect(res.body.length).toBe(4);
		});
	});
	describe('SURVEYS GET BY GAMESTATE ID', () => {
		test('should get survey results by gameStateId successfully', async () => {
			const res = await agent.get('/survey/game/' + gameStateId1).send();
			expect(res.status).toBe(200);
			expect(res.body).toBeTruthy();
			expect(res.body.length).toEqual(2);
		});
	});
	describe('SURVEYS GET BY all IDs', () => {
		test('should get survey by sessionId, gameStateId and avatarIdx successfully', async () => {
			const res = await agent.get('/survey/player/' + sessionId + '/' + gameStateId1 + '/' + avatarId1).send();
			expect(res.status).toBe(200);
			expect(res.body).toBeTruthy();
			expect(res.body.sessionId).toBe(sessionId);
			expect(res.body.gameStateId).toBe(gameStateId1);
		});
	});
	describe('SURVEY PROFILE', () => {
		const profile = {
			ageRange: '25_34',
			gender: 'woman',
			occupation: 'employee',
			playedBefore: 'no',
			economicsLevel: 'na',
		};

		test('should save the player profile with the feedback', async () => {
			const res = await agent.post('/survey/feedback').send({
				sessionId,
				gameStateId: gameStateId1,
				avatarIdx: avatarId1,
				depressedHappy: -2,
				...profile,
			});
			expect(res.status).toBe(200);

			const saved = await agent.get('/survey/player/' + sessionId + '/' + gameStateId1 + '/' + avatarId1).send();
			expect(saved.body).toEqual(expect.objectContaining({ depressedHappy: -2, ...profile }));
		});

		test('should reject a profile value outside the known options', async () => {
			const res = await agent.post('/survey/feedback').send({
				sessionId,
				gameStateId: gameStateId1,
				avatarIdx: avatarId1,
				ageRange: '99_120',
			});
			expect(res.status).toBe(400);
		});

		test('should require a yes or no on having played before', async () => {
			const res = await agent.post('/survey/feedback').send({
				sessionId,
				gameStateId: gameStateId1,
				avatarIdx: avatarId1,
				playedBefore: 'na',
			});
			expect(res.status).toBe(400);
		});
	});
	describe('SURVEY GROUP PERCEPTION', () => {
		test('should save how the player saw the rest of the group', async () => {
			const others = { greedyGenerous: -3, competitiveCooperative: 2 };
			const res = await agent.post('/survey/feedback').send({
				sessionId,
				gameStateId: gameStateId2,
				avatarIdx: avatarId1,
				greedyGenerous: 2,
				others,
			});
			expect(res.status).toBe(200);

			const saved = await agent.get('/survey/player/' + sessionId + '/' + gameStateId2 + '/' + avatarId1).send();
			expect(saved.body.greedyGenerous).toBe(2);
			expect(saved.body.others).toEqual(expect.objectContaining({ ...others, depressedHappy: 0 }));
		});

		test('should leave the group perception empty on an answer that never gave one', async () => {
			const saved = await agent.get('/survey/player/' + sessionId + '/' + gameStateId2 + '/' + avatarId2).send();
			expect(saved.body.others).toBeUndefined();
		});

		test('should reject a group perception outside the scale', async () => {
			const res = await agent.post('/survey/feedback').send({
				sessionId,
				gameStateId: gameStateId2,
				avatarIdx: avatarId1,
				others: { greedyGenerous: 4 },
			});
			expect(res.status).toBe(400);
		});
	});
	describe('SURVEY RESEARCH ROWS', () => {
		test('should return each answer with its session, game number and money, without the avatar', async () => {
			await SessionModel.create({
				_id: sessionId,
				name: 'Atelier test',
				shortId: 'abcd',
				gamesRules: [
					{ idx: 0, gameStateId: gameStateId1, typeMoney: GAME_TYPE.DEBT },
					{ idx: 1, gameStateId: gameStateId2, typeMoney: GAME_TYPE.JUNE },
				],
			});
			await agent.post('/survey/feedback').send({
				sessionId: new mongoose.Types.ObjectId().toString(),
				gameStateId: new mongoose.Types.ObjectId().toString(),
				avatarIdx: avatarId1,
			});

			const res = await agent.get('/survey/research').send();
			expect(res.status).toBe(200);
			expect(res.body.length).toBe(4);
			expect(res.body.every((row) => row.avatarIdx === undefined && row.sessionName === 'Atelier test')).toBe(true);
			expect(res.body.filter((row) => row.gameNumber === 1 && row.typeMoney === GAME_TYPE.DEBT).length).toBe(2);
			expect(res.body.filter((row) => row.gameNumber === 2 && row.typeMoney === GAME_TYPE.JUNE).length).toBe(2);
			expect(res.body.find((row) => row.gender === 'woman')).toEqual(
				expect.objectContaining({ gameStateId: gameStateId1, gameNumber: 1, ageRange: '25_34' })
			);
		});
	});
	describe('SURVEY REMOVE ALL BY GAMESTATE ID', () => {
		test('should remove all surveys by gameStateId successfully', async () => {
			const res = await agent.delete('/survey/game/' + gameStateId1).send();
			expect(res.status).toBe(200);
			expect(res.body).toBeTruthy();
			expect(res.body.deletedCount).toBe(2);
		});
	});
	describe('SURVEY REMOVE ALL BY SESSION ID', () => {
		test('should remove all surveys by sessionId successfully', async () => {
			const res = await agent.delete('/survey/session/' + sessionId).send();
			expect(res.status).toBe(200);
			expect(res.body).toBeTruthy();
			expect(res.body.deletedCount).toBe(2);
		});
	});
});
