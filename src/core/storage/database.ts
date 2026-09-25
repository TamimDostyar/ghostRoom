import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';

import type { Report } from '../report/report';

export class Database{
    private db: DatabaseSync;

    constructor(root: string){
        fs.mkdirSync(root, { recursive: true });
        this.db = new DatabaseSync(path.join(root, 'ghost.db'));
        this.db.exec(`
            CREATE TABLE IF NOT EXISTS sessions(
                id TEXT PRIMARY KEY,
                createdAt TEXT NOT NULL,
                updatedAt TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS messages(
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                sessionId TEXT NOT NULL,
                sender TEXT NOT NULL,
                text TEXT NOT NULL,
                at TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS commands(
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                sessionId TEXT NOT NULL,
                command TEXT NOT NULL,
                exitCode INTEGER NOT NULL,
                output TEXT NOT NULL,
                at TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS reports(
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                sessionId TEXT NOT NULL,
                at TEXT NOT NULL,
                commandCount INTEGER NOT NULL,
                summary TEXT NOT NULL
            );
        `);
    }

    upsertSession(id: string, createdAt: string, updatedAt: string): void{
        this.db.prepare(
            `INSERT INTO sessions(id, createdAt, updatedAt) VALUES(?, ?, ?)
             ON CONFLICT(id) DO UPDATE SET updatedAt = excluded.updatedAt`
        ).run(id, createdAt, updatedAt);
    }

    addMessage(sessionId: string, sender: string, text: string, at: string): void{
        this.db.prepare(
            `INSERT INTO messages(sessionId, sender, text, at) VALUES(?, ?, ?, ?)`
        ).run(sessionId, sender, text, at);
    }

    addCommand(sessionId: string, command: string, exitCode: number, output: string, at: string): void{
        this.db.prepare(
            `INSERT INTO commands(sessionId, command, exitCode, output, at) VALUES(?, ?, ?, ?, ?)`
        ).run(sessionId, command, exitCode, output, at);
    }

    addReport(sessionId: string, at: string, commandCount: number, summary: string): void{
        this.db.prepare(
            `INSERT INTO reports(sessionId, at, commandCount, summary) VALUES(?, ?, ?, ?)`
        ).run(sessionId, at, commandCount, summary);
    }

    reports(sessionId: string): Report[]{
        return this.db.prepare(
            `SELECT at, commandCount, summary FROM reports WHERE sessionId = ? ORDER BY id ASC`
        ).all(sessionId) as unknown as Report[];
    }

    recentCommands(sessionId: string, limit: number): { command: string, exitCode: number, output: string }[]{
        const rows = this.db.prepare(
            `SELECT command, exitCode, output FROM commands WHERE sessionId = ? ORDER BY id DESC LIMIT ?`
        ).all(sessionId, limit) as unknown as { command: string, exitCode: number, output: string }[];
        return rows.reverse();
    }
}
