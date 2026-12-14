import mongoose from 'mongoose';
import { SURVEY_PROFILE } from '@geco/shared';
import SurveyModel from './survey.model.js';
import SessionModel from '../session/session.model.js';

const SurveyService = {};

/* Create */
SurveyService.create = async (surveyObject) => {
	const newSurvey = new SurveyModel({
		sessionId: surveyObject.sessionId,
		gameStateId: surveyObject.gameStateId,
		avatarIdx: surveyObject.avatarIdx,
		depressedHappy: surveyObject.depressedHappy,
		individualCollective: surveyObject.individualCollective,
		insatisfiedAccomplished: surveyObject.insatisfiedAccomplished,
		greedyGenerous: surveyObject.greedyGenerous,
		competitiveCooperative: surveyObject.competitiveCooperative,
		anxiousConfident: surveyObject.anxiousConfident,
		agressiveAvenant: surveyObject.agressiveAvenant,
		irritableTolerant: surveyObject.irritableTolerant,
		dependantAutonomous: surveyObject.dependantAutonomous,
		poorRich: surveyObject.poorRich,
		others: surveyObject.others,
		ageRange: surveyObject.ageRange,
		gender: surveyObject.gender,
		occupation: surveyObject.occupation,
		playedBefore: surveyObject.playedBefore,
		economicsLevel: surveyObject.economicsLevel,
	});
	return await newSurvey.save();
};

/* Retrieve */
SurveyService.getBySessionGameStateAvatarIdx = async (sessionId, gameStateId, avatarIdx) => {
	return await SurveyModel.findOne({ sessionId: sessionId, gameStateId: gameStateId, avatarIdx: avatarIdx }).exec();
};
SurveyService.getByGameStateId = async (gameStateId) => {
	return await SurveyModel.find({ gameStateId }).exec();
};
SurveyService.getBySessionId = async (sessionId) => {
	return await SurveyModel.find({ sessionId }).exec();
};

/* Update */
SurveyService.update = async (id, updates) => {
	const updatesClean = {
		depressedHappy: updates.depressedHappy,
		individualCollective: updates.individualCollective,
		insatisfiedAccomplished: updates.insatisfiedAccomplished,
		greedyGenerous: updates.greedyGenerous,
		competitiveCooperative: updates.competitiveCooperative,
		anxiousConfident: updates.anxiousConfident,
		agressiveAvenant: updates.agressiveAvenant,
		irritableTolerant: updates.irritableTolerant,
		dependantAutonomous: updates.dependantAutonomous,
		poorRich: updates.poorRich,
		others: updates.others,
		ageRange: updates.ageRange,
		gender: updates.gender,
		occupation: updates.occupation,
		playedBefore: updates.playedBefore,
		economicsLevel: updates.economicsLevel,
	};
	return await SurveyModel.updateOne({ _id: id }, { $set: updatesClean }, { runValidators: true }).exec();
};

/** Every answer that belongs to a game still listed in its session, with the session name and date, the game number in the session and its money type; profile fields missing from answers stored before the profile existed come back blank. */
SurveyService.getResearchRows = async () => {
	const answers = await SurveyModel.find({}, { _id: 0, __v: 0, avatarIdx: 0, updatedAt: 0 }).lean().exec();
	const sessionIds = [...new Set(answers.map((answer) => answer.sessionId))].filter((id) => mongoose.isValidObjectId(id));
	const sessions = await SessionModel.find(
		{ _id: { $in: sessionIds } },
		{ name: 1, createdAt: 1, 'gamesRules.gameStateId': 1, 'gamesRules.typeMoney': 1 }
	)
		.lean()
		.exec();
	const games = new Map();
	sessions.forEach((session) =>
		session.gamesRules
			.filter((rule) => rule.gameStateId)
			.forEach((rule, index) =>
				games.set(String(rule.gameStateId), {
					sessionName: session.name,
					sessionDate: session.createdAt,
					gameNumber: index + 1,
					typeMoney: rule.typeMoney,
				})
			)
	);
	const blankProfile = Object.fromEntries(Object.keys(SURVEY_PROFILE).map((field) => [field, '']));
	return answers
		.filter((answer) => games.has(answer.gameStateId))
		.map((answer) => ({ ...blankProfile, ...answer, ...games.get(answer.gameStateId) }));
};

/* Remove */
SurveyService.removeAllBySessionId = async (sessionId) => {
	return await SurveyModel.deleteMany({ sessionId }).exec();
};
SurveyService.removeAllByGameStateId = async (gameStateId) => {
	return await SurveyModel.deleteMany({ gameStateId }).exec();
};

export default SurveyService;
