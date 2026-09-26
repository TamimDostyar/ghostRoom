import { randomUUID } from 'node:crypto';

import { JsonFileStore } from '../storage/jsonFileStore';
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

// Chat sessions, saved as JSON files (the source of truth) and mirrored into the database.
export class SessionStore extends JsonFileStore<Session>{
    private static readonly ID_LENGTH = 8;

    constructor(dir: string, private db: Database){
        super(dir);
    }

    create(): Session{
        const now = new Date().toISOString();
        const session: Session = { id: randomUUID().slice(0, SessionStore.ID_LENGTH), createdAt: now, updatedAt: now, messages: [] };
        this.save(session);
        return session;
    }

    load(id: string): Session | null{
        return this.read(id);
    }

    // Newest first.
    list(): Session[]{
        return this.ids()
            .map((id) => this.read(id))
            .filter((session): session is Session => session !== null)
            .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    }

    append(session: Session, from: SessionMessage['from'], text: string): void{
        const now = new Date().toISOString();
        session.messages.push({ from, text, at: now });
        session.updatedAt = now;
        this.save(session);
        this.db.addMessage(session.id, from, text, now);
    }

    private save(session: Session): void{
        this.write(session.id, session);
        this.db.upsertSession(session.id, session.createdAt, session.updatedAt);
    }
}

export type { Session, SessionMessage };
