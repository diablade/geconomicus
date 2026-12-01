import Joi from 'joi';
import { isValidObjectId } from '../misc/validate.tool.js';
import { ADMIN_COLLECTIONS } from './admin.service.js';

const sessionId = Joi.string().custom(isValidObjectId).required().messages({
	'any.invalid': 'Invalid session ID format',
	'any.required': 'Session ID is required',
});

export const sanitize = {
	login: Joi.object({ password: Joi.string().required() }).required(),
	deleteSession: Joi.object({ sessionId }).required(),
	devMode: Joi.object({ sessionId, devMode: Joi.boolean().required() }).required(),
	export: Joi.object({
		sessionId: Joi.string().custom(isValidObjectId).allow(null, '').messages({
			'any.invalid': 'Invalid session ID format',
		}),
		collections: Joi.array()
			.items(Joi.string().valid(...Object.keys(ADMIN_COLLECTIONS)))
			.min(1)
			.unique()
			.required(),
	}).required(),
};
