import type { Session, SessionMessage, SessionStore } from './session';

type SessionListener = (session: Session) => void;
type DriverListener = (on: boolean) => void;

export class Conversation{
    private session: Session;
    private driverOn = false;
    private sessionListener: SessionListener = () => {};
    private driverListener: DriverListener = () => {};

    constructor(private sessions: SessionStore){
        this.session = sessions.create();
    }

    get current(): Session{
        return this.session;
    }

    get driver(): boolean{
        return this.driverOn;
    }

    onSessionChanged(listener: SessionListener): void{
        this.sessionListener = listener;
    }

    onDriverChanged(listener: DriverListener): void{
        this.driverListener = listener;
    }

    setDriver(on: boolean): void{
        this.driverOn = on;
        this.driverListener(on);
    }

    record(from: SessionMessage['from'], text: string, session: Session = this.session): void{
        this.sessions.append(session, from, text);
    }

    history(): Session[]{
        return this.sessions.list();
    }

    startNew(): Session{
        this.switchTo(this.sessions.create());
        return this.session;
    }

    resume(id: string): Session | null{
        const found = this.sessions.load(id);
        if (found){
            this.switchTo(found);
        }
        return found;
    }

    private switchTo(session: Session): void{
        this.session = session;
        this.sessionListener(session);
    }
}
