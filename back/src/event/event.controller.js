import EventService from './event.service.js';
import log from '#config/log';
import GameStateManager from '../gameState/managers/GameStateManager.js';

const EventController = {};
/**
 * @description Get event by ID
 * @route GET /api/events/:id
 * @access Private
 */
EventController.getBySessionId = async (req, res) => {
    try {
        const { sessionId } = req.params;
        const event = await EventService.getBySessionId(sessionId);

        if (!event) {
            return res.status(404).json({
                message: 'ERROR.EVENT_NOT_FOUND'
            });
        }

        return res.status(200).json({ data: event });
    }
    catch (error) {
        log.error(`Error fetching event: `, error);
        return res.status(500).json({
            message: 'ERROR.GET_EVENTS',
            error: error.message
        });
    }
};

/**
 * @description Get all events of a game, the ones still buffered in memory included
 * @route GET /api/events/session/:sessionId/game/:gameStateId
 * @access Private
 */
EventController.getByGameStateId = async (req, res) => {
    try {
        const {
            gameStateId
        } = req.params;
        const persisted = await EventService.getByGameStateId(gameStateId);
        const events = persisted.concat(GameStateManager.get(gameStateId)?.events ?? []);
        return res.status(200).json({
            count: events.length,
            data: events
        });
    }
    catch (error) {
        log.error(`Error fetching events: `, error);
        return res.status(500).json({
            message: 'ERROR.GET_EVENTS',
            error: error.message
        });
    }
};

export default EventController;
