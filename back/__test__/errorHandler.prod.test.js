import { describe, expect, jest, test } from '@jest/globals';

process.env.GECO_NODE_ENV = 'production';

const { errorHandler } = await import('../src/middleware/errorHandler.middleware.js');

/** A minimal Express response that records the status and JSON body it is given. */
const fakeResponse = () => {
	const res = {};
	res.status = jest.fn(() => res);
	res.json = jest.fn(() => res);
	return res;
};

describe('ERROR HANDLER IN PRODUCTION', () => {
	test('answers with the message only, without stack or context', () => {
		const req = { method: 'POST', originalUrl: '/session/delete', ip: '::1', get: () => 'jest', body: { password: 'secret' }, params: {} };
		const res = fakeResponse();

		errorHandler(new Error('ERROR.GENERIC'), req, res, jest.fn());

		expect(res.status).toHaveBeenCalledWith(500);
		expect(res.json).toHaveBeenCalledWith({ message: 'ERROR.GENERIC', status: 500 });
	});
});
