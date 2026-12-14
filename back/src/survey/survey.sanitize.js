import Joi from 'joi';
import { SURVEY_PROFILE } from '@geco/shared';
import { isValidObjectId } from '../misc/validate.tool.js';

export const sanitize = {
	addFeedback: Joi.object({
		sessionId: Joi.string().custom(isValidObjectId).required().messages({
			'any.invalid': 'Invalid session ID format',
			'any.required': 'Session ID is required',
		}),
		gameStateId: Joi.string().custom(isValidObjectId).required().messages({
			'any.invalid': 'Invalid game state ID format',
			'any.required': 'Game state ID is required',
		}),
		avatarIdx: Joi.number().required().messages({
			'any.invalid': 'Invalid avatar index',
			'any.required': 'Avatar index is required',
		}),
		depressedHappy: Joi.number().min(-3).max(3).default(0),
		individualCollective: Joi.number().min(-3).max(3).default(0),
		insatisfiedAccomplished: Joi.number().min(-3).max(3).default(0),
		greedyGenerous: Joi.number().min(-3).max(3).default(0),
		competitiveCooperative: Joi.number().min(-3).max(3).default(0),
		anxiousConfident: Joi.number().min(-3).max(3).default(0),
		agressiveAvenant: Joi.number().min(-3).max(3).default(0),
		irritableTolerant: Joi.number().min(-3).max(3).default(0),
		dependantAutonomous: Joi.number().min(-3).max(3).default(0),
		poorRich: Joi.number().min(-3).max(3).default(0),
		others: Joi.object({
			depressedHappy: Joi.number().min(-3).max(3).default(0),
			insatisfiedAccomplished: Joi.number().min(-3).max(3).default(0),
			anxiousConfident: Joi.number().min(-3).max(3).default(0),
			agressiveAvenant: Joi.number().min(-3).max(3).default(0),
			greedyGenerous: Joi.number().min(-3).max(3).default(0),
			irritableTolerant: Joi.number().min(-3).max(3).default(0),
			individualCollective: Joi.number().min(-3).max(3).default(0),
			competitiveCooperative: Joi.number().min(-3).max(3).default(0),
			dependantAutonomous: Joi.number().min(-3).max(3).default(0),
		}),
		ageRange: Joi.string().valid('', ...SURVEY_PROFILE.ageRange).default(''),
		gender: Joi.string().valid('', ...SURVEY_PROFILE.gender).default(''),
		occupation: Joi.string().valid('', ...SURVEY_PROFILE.occupation).default(''),
		playedBefore: Joi.string().valid('', ...SURVEY_PROFILE.playedBefore).default(''),
		economicsLevel: Joi.string().valid('', ...SURVEY_PROFILE.economicsLevel).default(''),
	}).required(),
	allowAvatarEditSurvey: Joi.object({
		sessionId: Joi.string().custom(isValidObjectId).required().messages({
			'any.invalid': 'Invalid session ID format',
			'any.required': 'Session ID is required',
		}),
		avatarIdx: Joi.number().required().messages({
			'any.invalid': 'Invalid avatar index',
			'any.required': 'Avatar index is required',
		}),
	}).required(),
	getBySessionGameStateAvatarIdx: Joi.object({
		sessionId: Joi.string().custom(isValidObjectId).required().messages({
			'any.invalid': 'Invalid session ID format',
			'any.required': 'Session ID is required',
		}),
		gameStateId: Joi.string().custom(isValidObjectId).required().messages({
			'any.invalid': 'Invalid game state ID format',
			'any.required': 'Game state ID is required',
		}),
		avatarIdx: Joi.number().required().messages({
			'any.invalid': 'Invalid avatar index',
			'any.required': 'Avatar index is required',
		}),
	}).required(),
	getBySessionId: Joi.object({
		sessionId: Joi.string().custom(isValidObjectId).required().messages({
			'any.invalid': 'Invalid session ID format',
			'any.required': 'Session ID is required',
		}),
	}).required(),
	getByGameStateId: Joi.object({
		gameStateId: Joi.string().custom(isValidObjectId).required().messages({
			'any.invalid': 'Invalid game state ID format',
			'any.required': 'Game state ID is required',
		}),
	}).required(),
	removeAllBySessionId: Joi.object({
		sessionId: Joi.string().custom(isValidObjectId).required().messages({
			'any.invalid': 'Invalid session ID format',
			'any.required': 'Session ID is required',
		}),
	}).required(),
	removeAllByGameStateId: Joi.object({
		gameStateId: Joi.string().custom(isValidObjectId).required().messages({
			'any.invalid': 'Invalid game state ID format',
			'any.required': 'Game state ID is required',
		}),
	}).required(),
};
