import mongoose from 'mongoose';
import SessionModel from '../session/session.model.js';
import GameStateModel from '../gameState/game.state.model.js';
import EventModel from '../event/event.model.js';
import SurveyModel from '../survey/survey.model.js';
import GameStateService from '../gameState/services/game.state.service.js';
import SessionService from '../session/session.service.js';
import EventService from '../event/event.service.js';
import SurveyService from '../survey/survey.service.js';
import log from '#config/log';

export const ADMIN_COLLECTIONS = {
	sessions: SessionModel,
	gameStates: GameStateModel,
	events: EventModel,
	surveys: SurveyModel,
};

/** Builds the Mongo filter selecting one session's documents in a collection, or everything when no session is given. */
const sessionFilter = (name, sessionId) => {
	if (!sessionId) return {};
	const objectId = new mongoose.Types.ObjectId(sessionId);
	if (name === 'sessions') return { _id: objectId };
	if (name === 'surveys') return { sessionId };
	return { sessionId: objectId };
};

const AdminService = {};

/** Reads the raw documents of the chosen collections, for one session or all of them, fully in memory. */
AdminService.export = async (collections, sessionId) => {
	const dump = { exportedAt: new Date(), sessionId: sessionId || null };
	for (const name of collections) {
		dump[name] = await ADMIN_COLLECTIONS[name].collection.find(sessionFilter(name, sessionId)).toArray();
	}
	return dump;
};

/** Upserts every document of a dump by _id, so importing twice is harmless and nothing absent from the dump is touched. */
AdminService.import = async (dump) => {
	const counts = {};
	for (const name of Object.keys(ADMIN_COLLECTIONS)) {
		const docs = dump[name];
		if (!Array.isArray(docs) || docs.length === 0) continue;
		const result = await ADMIN_COLLECTIONS[name].collection.bulkWrite(
			docs.map((doc) => ({ replaceOne: { filter: { _id: doc._id }, replacement: doc, upsert: true } })),
			{ ordered: false }
		);
		counts[name] = result.upsertedCount + result.matchedCount;
	}
	log.info(`[AdminService] imported ${JSON.stringify(counts)}`);
	return counts;
};

/** Deletes the games, events and surveys whose session no longer exists, tearing orphan games out of memory too. */
AdminService.clean = async () => {
	const sessionIds = await SessionModel.distinct('_id');
	const orphanGames = await GameStateModel.find({ sessionId: { $nin: sessionIds } }, { _id: 1 }).lean();
	for (const { _id } of orphanGames) {
		await GameStateService.delete(_id.toString());
	}
	const events = await EventModel.deleteMany({ sessionId: { $nin: sessionIds } }).exec();
	const surveys = await SurveyModel.deleteMany({ sessionId: { $nin: sessionIds.map(String) } }).exec();
	const counts = { gameStates: orphanGames.length, events: events.deletedCount, surveys: surveys.deletedCount };
	log.info(`[AdminService] cleaned orphans ${JSON.stringify(counts)}`);
	return counts;
};

/** Deletes a session after its games, events and surveys, so a failure midway leaves the session in place and a retry finishes the job. */
AdminService.deleteSession = async (sessionId) => {
	await GameStateService.removeAllBySessionId(sessionId);
	await EventService.removeAllBySessionId(sessionId);
	await SurveyService.removeAllBySessionId(sessionId);
	return SessionService.delete(sessionId);
};

export default AdminService;
