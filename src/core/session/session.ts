import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

import type { Database } from '../storage/database';

interface SessionMessage{
    from: 'user' | 'ghost' | 'terminal',
    text: string,
    at: string,
}

interface Session{
    id: string,
    createdAt: string,
    updatedAt: string,
    messages: SessionMessage[],
}

export class SessionStore{
    constructor(private dir: string, private db?: Database){
        fs.mkdirSync(this.dir, { recursive: true });
    }

    create(): Session{
        const now = new Date().toISOString();
        const session: Session = { id: randomUUID().slice(0, 8), createdAt: now, updatedAt: now, messages: [] };
        this.save(session);
        return session;
    }

    load(id: string): Session | null{
        const file = this.fileFor(id);
        if (!file || !fs.existsSync(file)){
            return null;
        }
        return JSON.parse(fs.readFileSync(file, 'utf8'));
    }

    list(): Session[]{
        return fs.readdirSync(this.dir)
            .filter((name) => name.endsWith('.json'))
            .map((name) => this.load(name.slice(0, -5)))
            .filter((session): session is Session => session !== null)
            .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    }

    append(session: Session, from: SessionMessage['from'], text: string): void{
        const now = new Date().toISOString();
        session.messages.push({ from, text, at: now });
        session.updatedAt = now;
        this.save(session);
        this.db?.addMessage(session.id, from, text, now);
    }

    private save(session: Session): void{
        fs.writeFileSync(this.fileFor(session.id)!, JSON.stringify(session, null, 2));
        this.db?.upsertSession(session.id, session.createdAt, session.updatedAt);
    }

    private fileFor(id: string): string | null{
        if (!/^[\w-]+$/.test(id)){
            return null;
        }
        return path.join(this.dir, `${id}.json`);
    }
}

export type { Session, SessionMessage };
