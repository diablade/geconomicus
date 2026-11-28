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

describe('SESSION DELETE IN PRODUCTION', () => {
	test('refuses the dev password and deletes only with the admin password', async () => {
		const session = await SessionModel.create({ name: 'Atelier prod', shortId: 'prod' });
		const sessionId = session._id.toString();

		const withDevPassword = await agent.post('/session/delete').send({ sessionId, password: 'admin' });
		expect(withDevPassword.status).toBe(500);
		expect(await SessionModel.findById(sessionId)).not.toBeNull();

		const withAdminPassword = await agent.post('/session/delete').send({ sessionId, password: ADMIN_PASSWORD });
		expect(withAdminPassword.status).toBe(200);
		expect(await SessionModel.findById(sessionId)).toBeNull();
	});
});
