import { BSON } from 'mongodb';
import log from '#config/log';
import AdminService from './admin.service.js';
import SessionService from '../session/session.service.js';
import { isAdminPassword, signAdminToken, verifyAdminToken } from '../misc/token.service.js';

const AdminController = {};

/** Trades the admin password for a short-lived admin JWT. */
AdminController.login = async (req, res) => {
	try {
		if (await isAdminPassword(req.body.password)) {
			log.info(`[AdminController] admin login from ${req.ip}`);
			return res.status(200).json({ token: signAdminToken() });
		}
		log.warn(`[AdminController] refused admin login from ${req.ip}`);
		return res.status(401).json({ message: 'ERROR.ADMIN_UNAUTHORIZED' });
	} catch (err) {
		log.error(`[AdminController] login error:`, err);
		return res.status(500).json({ message: 'ERROR.ADMIN_UNAUTHORIZED' });
	}
};

/** Rejects the request with 401 unless its Authorization header holds a valid admin JWT. */
AdminController.requireAdmin = (req, res, next) => {
	if (verifyAdminToken(req.get('authorization')?.replace(/^Bearer /, ''))) return next();
	return res.status(401).json({ message: 'ERROR.ADMIN_SESSION_EXPIRED' });
};

/** Sends the chosen collections as Extended JSON, which keeps ObjectIds and Dates intact for a later import. */
AdminController.export = async (req, res) => {
	try {
		const dump = await AdminService.export(req.body.collections, req.body.sessionId);
		return res.status(200).send(BSON.EJSON.stringify(dump, { relaxed: true }));
	} catch (err) {
		log.error(`[AdminController] export error:`, err);
		return res.status(500).json({ message: 'ERROR.ADMIN_EXPORT' });
	}
};

/** Parses an Extended JSON dump sent as plain text and upserts its documents. */
AdminController.import = async (req, res) => {
	let dump;
	try {
		dump = BSON.EJSON.parse(typeof req.body === 'string' ? req.body : '', { relaxed: true });
	} catch {
		return res.status(400).json({ message: 'ERROR.ADMIN_IMPORT_FORMAT' });
	}
	if (!dump || typeof dump !== 'object' || Array.isArray(dump)) {
		return res.status(400).json({ message: 'ERROR.ADMIN_IMPORT_FORMAT' });
	}
	try {
		return res.status(200).json(await AdminService.import(dump));
	} catch (err) {
		log.error(`[AdminController] import error:`, err);
		return res.status(500).json({ message: 'ERROR.ADMIN_IMPORT' });
	}
};

/** Deletes games, events and surveys left behind by deleted sessions. */
AdminController.clean = async (req, res) => {
	try {
		return res.status(200).json(await AdminService.clean());
	} catch (err) {
		log.error(`[AdminController] clean error:`, err);
		return res.status(500).json({ message: 'ERROR.ADMIN_CLEAN' });
	}
};

/** Deletes a session with its games, events and surveys. */
AdminController.deleteSession = async (req, res) => {
	try {
		return res.status(200).json(await AdminService.deleteSession(req.body.sessionId));
	} catch (err) {
		log.error(`[AdminController] delete session error:`, err);
		return res.status(500).json({ message: 'ERROR.SESSION_REMOVE_BY_ID' });
	}
};

/** Turns a session's dev mode on or off. */
AdminController.setDevMode = async (req, res) => {
	try {
		const session = await SessionService.update(req.body.sessionId, { devMode: req.body.devMode });
		return res.status(200).json({ _id: session._id, devMode: session.devMode });
	} catch (err) {
		log.error(`[AdminController] dev mode error:`, err);
		return res.status(500).json({ message: 'ERROR.UPDATE' });
	}
};

export default AdminController;
