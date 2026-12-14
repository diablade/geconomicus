import mongoose from 'mongoose';
import { SURVEY_PROFILE } from '@geco/shared';
const Schema = mongoose.Schema;

const SurveySchema = new Schema(
	{
		sessionId: { type: String, required: true },
		gameStateId: { type: String, required: true },
		avatarIdx: { type: String, required: true },
		depressedHappy: { type: Number, required: true, default: 0 },
		individualCollective: { type: Number, required: true, default: 0 },
		insatisfiedAccomplished: { type: Number, required: true, default: 0 },
		greedyGenerous: { type: Number, required: true, default: 0 },
		competitiveCooperative: { type: Number, required: true, default: 0 },
		anxiousConfident: { type: Number, required: true, default: 0 },
		agressiveAvenant: { type: Number, required: true, default: 0 },
		irritableTolerant: { type: Number, required: true, default: 0 },
		dependantAutonomous: { type: Number, required: true, default: 0 },
		poorRich: { type: Number, required: true, default: 0 },
		others: {
			depressedHappy: Number,
			insatisfiedAccomplished: Number,
			anxiousConfident: Number,
			agressiveAvenant: Number,
			greedyGenerous: Number,
			irritableTolerant: Number,
			individualCollective: Number,
			competitiveCooperative: Number,
			dependantAutonomous: Number,
		},
		ageRange: { type: String, enum: ['', ...SURVEY_PROFILE.ageRange], default: '' },
		gender: { type: String, enum: ['', ...SURVEY_PROFILE.gender], default: '' },
		occupation: { type: String, enum: ['', ...SURVEY_PROFILE.occupation], default: '' },
		playedBefore: { type: String, enum: ['', ...SURVEY_PROFILE.playedBefore], default: '' },
		economicsLevel: { type: String, enum: ['', ...SURVEY_PROFILE.economicsLevel], default: '' },
	},
	{ timestamps: true }
);

SurveySchema.index({ sessionId: 1, gameStateId: 1, avatarIdx: 1 }, { unique: true });

export default SurveySchema;
