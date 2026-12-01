import EventModel from './event.model.js';
import mongoose from 'mongoose';
import log from '#config/log';
import LkGuard from '../gameState/helpers/lk.guard.js';
import socket from '#config/socket';
import { IO, ROOMS } from '@geco/shared';

const EventService = {};
const broadcasted = new WeakSet();

/**
 * Sends each event once to the table room of its game, stamping the `_id` it keeps in DB so the
 * animator view can merge the live stream with a later fetch without duplicates.
 * @param {object[]} events - buffered or freshly saved events; already-sent objects are skipped
 */
EventService.broadcast = (events) => {
	const byGame = new Map();
	for (const ev of events) {
		if (broadcasted.has(ev) || !ev.gameStateId) continue;
		broadcasted.add(ev);
		ev._id ??= new mongoose.Types.ObjectId();
		const gameStateId = String(ev.gameStateId);
		byGame.set(gameStateId, [...(byGame.get(gameStateId) ?? []), ev]);
	}
	byGame.forEach((list, gameStateId) => socket.emitTo(ROOMS.gameStateTable(gameStateId), IO.EVENT, list));
};

/* Retrieve */
/**
 * Replay order. Sorting on `at` alone leaves ties unordered, and a batch such as one DU tick
 * stamps every event it emits with the same `at`. `_id` breaks the tie in insertion order, so
 * the rising partial sums those events carry are read back in the order they were written.
 */
const REPLAY_ORDER = { at: 1, _id: 1 };

/** Every event of a session, in replay order. */
EventService.getBySessionId = async (sessionId) => {
	return await EventModel.find({
		sessionId,
	})
		.sort(REPLAY_ORDER)
		.lean()
		.exec();
};
/** Every event of one game, in replay order. */
EventService.getByGameStateId = async (gameStateId) => {
	return await EventModel.find({
		gameStateId,
	})
		.sort(REPLAY_ORDER)
		.lean()
		.exec();
};

/** Every event one avatar emitted or received in a game, in replay order. */
EventService.getByAvatarIdx = async (gameStateId, avatarIdx) => {
	return await EventModel.find({
		gameStateId,
		$or: [{ emitter: avatarIdx }, { receiver: avatarIdx }],
	})
		.sort(REPLAY_ORDER)
		.lean()
		.exec();
};

/* Post */
/**
 * @description Post an event
 * @param {string} typeEvent - The type of the event
 * @param {string} sessionId - The ID of the session
 * @param {string} gameStateId - The ID of the game state
 * @param {string} emitter - The emitter of the event
 * @param {string} receiver - The receiver of the event
 * @param {object} payload - The payload of the event
 * @returns {Promise<EventModel>} The created event
 */
EventService.postNow = async (typeEvent, sessionId, gameStateId, emitter, receiver, payload) => {
	log.debug(`[EventService] postNow: ${typeEvent} for game: ${gameStateId}`);
	LkGuard.assertEventContract(typeEvent, sessionId, gameStateId, payload);
	const newEvent = new EventModel({
		typeEvent,
		sessionId,
		gameStateId,
		emitter,
		receiver,
		payload,
	});
	const saved = await newEvent.save();
	EventService.broadcast([saved]);
	return saved;
};

/* Post */
/**
 * @description Post many events, live-broadcasting the ones not sent yet. Each keeps the `_id`
 * stamped at broadcast, so a retry after a partial write skips what already landed.
 * @param {Array<object>} eventObjects - The array of event objects to post
 * @param {string} gameStateId - The ID of the game state
 * @returns {Promise<Array<EventModel>>} The created events
 */
EventService.postMany = async (eventObjects, gameStateId) => {
	log.debug(`[EventService] posting: ${eventObjects.length || 0} events for game: ${gameStateId}`);

	if (!Array.isArray(eventObjects) || eventObjects.length === 0) {
		return [];
	}
	EventService.broadcast(eventObjects);
	const newEvents = eventObjects.map((eventObject) => ({
		_id: eventObject._id,
		typeEvent: eventObject.typeEvent,
		sessionId: new mongoose.Types.ObjectId(eventObject.sessionId),
		gameStateId: new mongoose.Types.ObjectId(eventObject.gameStateId),
		emitter: eventObject.emitter,
		receiver: eventObject.receiver,
		payload: eventObject.payload,
		at: eventObject.at || new Date(),
	}));
	try {
		return await EventModel.insertMany(newEvents, { ordered: false, throwOnValidationError: true });
	} catch (err) {
		if (err.writeErrors?.length && err.writeErrors.every((e) => e.code === 11000)) return err.insertedDocs ?? [];
		throw err;
	}
};

/* Remove */
EventService.removeAllBySessionId = async (sessionId) => {
	log.info(`[EventService] removeAllBySessionId: ${sessionId}`);
	return await EventModel.deleteMany({ sessionId }).exec();
};
EventService.removeAllByGameStateId = async (gameStateId) => {
	log.info(`[EventService] removeAllByGameStateId: ${gameStateId}`);
	return await EventModel.deleteMany({ gameStateId }).exec();
};

export default EventService;
