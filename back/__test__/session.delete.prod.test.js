import { afterAll, beforeAll, describe, expect, test } from '@jest/globals';
import bcrypt from 'bcrypt';
import request from 'supertest';
import db from '#configTest/database';

const ADMIN_PASSWORD = 'le-vrai-mot-de-passe';
process.env.GECO_NODE_ENV = 'production';
process.env.GECO_ADMIN_PASSWORD = bcrypt.hashSync(ADMIN_PASSWORD, 4);

const { default: app } = await import('../src/app.js');
const { default: SessionModel } = await import('../src/session/session.model.js');

const agent = request.agent(app);

beforeAll(async () => await db.connect());
afterAll(async () => {
	await db.clear();
	await db.close();
});

describe('ADMIN LOGIN IN PRODUCTION', () => {
	test('refuses the dev password, and only the issued token deletes a session', async () => {
		const session = await SessionModel.create({ name: 'Atelier prod', shortId: 'prod' });
		const sessionId = session._id.toString();

		expect((await agent.post('/admin/login').send({ password: 'admin' })).status).toBe(401);

		const noToken = await agent.post('/admin/session/delete').send({ sessionId });
		expect(noToken.status).toBe(401);
		expect(await SessionModel.findById(sessionId)).not.toBeNull();

		const login = await agent.post('/admin/login').send({ password: ADMIN_PASSWORD });
		expect(login.status).toBe(200);
		const deleted = await agent
			.post('/admin/session/delete')
			.set('Authorization', `Bearer ${login.body.token}`)
			.send({ sessionId });
		expect(deleted.status).toBe(200);
		expect(await SessionModel.findById(sessionId)).toBeNull();
	});
});
