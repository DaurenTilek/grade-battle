import path from 'node:path';
import express from 'express';

const app = express();

app.use(express.json());
app.use(express.static(path.join(import.meta.dirname, '../../client')));

export default app;
