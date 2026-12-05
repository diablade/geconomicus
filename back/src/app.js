import express from 'express';
import env from '#config/env';
import morgan from 'morgan';
import cors from 'cors';
import compression from 'compression';
import { errorHandler } from './middleware/errorHandler.middleware.js';

// IMPORT ROUTES
import legacyGameRoutes from './legacy/game/game.routes.js';
import legacyBankRoutes from './legacy/bank/bank.routes.js';
import legacyPlayerRoutes from './legacy/player/player.routes.js';
import sessionRoutes from './session/session.routes.js';
import eventsRoutes from './event/event.routes.js';
import surveyRoutes from './survey/survey.routes.js';
import avatarRoutes from './session/avatar/avatar.routes.js';
import rulesRoutes from './session/rules/rules.routes.js';
import gameStateRoutes from './gameState/game.state.routes.js';
import toolsRoutes from './tools/tools.routes.js';
import adminRoutes from './admin/admin.routes.js';

const LOCAL_NETWORK_ORIGIN =
	/^http:\/\/(localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)(:\d+)?$/;

const app = express();
// Enable trust proxy for correct client IP detection
app.set('trust proxy', true);
// CORS POLICY
// app.use(cors())
app.use(
	cors({
		origin: [
			'http://localhost:4200',
			'https://geconomicus.fr',
			'https://geco.ovh',
			...(process.env.GECO_NODE_ENV === 'production' ? [] : [LOCAL_NETWORK_ORIGIN]),
		],
		credentials: false,
	})
);

// USE MIDDLEWARE

// Middleware to block bots
const botPattern = /bot|crawler|spider|crawling/i;
app.use((req, res, next) => {
	if (botPattern.test(req.headers['user-agent'])) {
		// Respond with 403 Forbidden for bots
		return res.status(403).json({ message: 'Forbidden' });
	}
	next();
});

// Middleware to allow only specific paths to be logged by Morgan (for better readability of logs)
const acceptedPathToBeLogged =
	/^\/(bank|game|player|session|rules|survey|event|avatar|game-state|bank-state|status|admin)(\/|$)/;
app.use((req, res, next) => {
	res.setHeader('Content-Type', 'application/json; charset=utf-8');
	req.headers['accept-charset'] = 'utf-8';
	next();
});

// Morgan logger setup: Log only defined routes
app.use(
	morgan(
		':remote-addr | :remote-user | [:date[clf]] | :method | ":url" | :status | res-size: :res[content-length] | :response-time ms',
		{
			skip: (req, res) => {
				return !acceptedPathToBeLogged.test(req.originalUrl);
			},
		}
	)
);

app.use(compression());

// Ensure all requests and responses use UTF-8 encoding
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// MAIN ROUTES middleware
//legacy routes for old version of the app
app.use('/bank', legacyBankRoutes);
app.use('/game', legacyGameRoutes);
app.use('/player', legacyPlayerRoutes);
//new app routes
app.use('/session', sessionRoutes);
app.use('/rules', rulesRoutes);
app.use('/survey', surveyRoutes);
app.use('/events', eventsRoutes);
app.use('/avatar', avatarRoutes);
app.use('/game-state', gameStateRoutes);
app.use('/tools', toolsRoutes);
app.use('/admin', adminRoutes);

//api health routes
app.get('/status', (req, res) => {
	return res.status(200).json({
		status: 'running',
		version: env.version,
	});
});

//api memory routes
app.get('/debug/memory', (req, res) => {
	const used = process.memoryUsage();
	return res.status(200).json({
		status: 'running',
		version: env.version,
		memoryUsage: {
			rss: `${Math.round((used.rss / 1024 / 1024) * 100) / 100} MB`,
			heapTotal: `${Math.round((used.heapTotal / 1024 / 1024) * 100) / 100} MB`,
			heapUsed: `${Math.round((used.heapUsed / 1024 / 1024) * 100) / 100} MB`,
			external: `${Math.round((used.external / 1024 / 1024) * 100) / 100} MB`,
		},
	});
});

// Catch-all for non-matching routes (404 handler)
app.use((req, res, next) => {
	return res.status(404).json({ not: 'Found' });
});

// Error handling middleware (must be last)
app.use(errorHandler);

export default app;
