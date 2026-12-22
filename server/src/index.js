import 'dotenv/config';
import { createServer } from 'node:http';
import { WebSocketServer } from 'ws';
import { app, initialize } from './app.js';

const server = createServer(app);
new WebSocketServer({ server, path: '/ws' });

await initialize();

const port = Number(process.env.PORT || 4000);
server.listen(port, () => console.log(`Democracy Land API listening on :${port}`));
