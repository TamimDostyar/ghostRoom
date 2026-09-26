import type { ChatTurn, ModelRouter } from './router';
import type { FinishedCommand } from '../terminal/shellIntegration';
import type { Session, SessionMessage } from '../session/session';
import type { Report } from '../report/report';

const MEMORY_TURNS = 40;
const OUTPUT_LIMIT = 1500;

const LABEL: Record<SessionMessage['from'], string> = {
    user: 'User',
    ghost: 'Ghost',
    terminal: 'Terminal',
};

export interface Status{
    label: string,
    progress?: number,
}

export class GhostAssistant{
    private statusListener: (status: Status | null) => void = () => {};

    constructor(private router: ModelRouter){}

    onStatus(listener: (status: Status | null) => void): void{
        this.statusListener = listener;
    }

    async load(): Promise<boolean>{
        const model = this.router.current;
        const ready = await model.isAvailable((progress) => this.statusListener({ label: `loading ${model.name}`, progress }));
        this.statusListener(null);
        return ready;
    }

    async ask(prompt: string): Promise<string>{
        const model = this.router.current;
        if (!(await this.load())){
            return `${model.name} is not available. Run ghost --doctor`;
        }
        this.statusListener({ label: `${model.name} thinking` });
        try {
            return await model.runSystemModel(prompt);
        } catch (error) {
            return `${model.name} error: ${(error as Error).message}`;
        } finally {
            this.statusListener(null);
        }
    }

    chat(text: string, session: Session, driver: boolean, reports: Report[] = [], recent: FinishedCommand[] = []): Promise<string>{
        return this.askChat(GhostAssistant.withMemory(session, reports, recent, driver));
    }

    private async askChat(turns: ChatTurn[]): Promise<string>{
        const model = this.router.current;
        if (!(await this.load())){
            return `${model.name} is not available. Run ghost --doctor`;
        }
        this.statusListener({ label: `${model.name} thinking` });
        try {
            return await model.runChat(turns);
        } catch (error) {
            return `${model.name} error: ${(error as Error).message}`;
        } finally {
            this.statusListener(null);
        }
    }

    explainFailure(command: FinishedCommand): Promise<string>{
        return this.ask(
            `The user ran this command in their terminal and it failed.\n\n` +
            `Command: ${command.command}\nExit code: ${command.exitCode}\nOutput:\n${command.output}\n\n` +
            `Briefly say what went wrong and give the corrected command. Keep it super short, one line command and 1 - 2 sentences only feedback. ` +
            `Put the corrected command in a bash code block. ` +
            `If it looks like a typo, give the command they most likely meant.`
        );
    }

    summarize(activity: string): Promise<string>{
        return this.ask(
            `You are keeping a strictly factual running log for an authorized security assessment.\n` +
            `Below are the terminal commands and their real output since the last report.\n` +
            `Summarize only what actually happened, using only the output shown. Words like "clear", ` +
            `"ls", or "cd" are shell commands, not usernames, credentials, or findings. Do NOT invent ` +
            `vulnerabilities, credentials, usernames, or findings, and only mention a flag, credential, ` +
            `or vulnerability if it appears verbatim in the output above. Be concise. If nothing ` +
            `notable happened, reply with exactly "No notable activity." and nothing else.\n\n${activity}`
        );
    }

    // Ghost is stateless per request, so its memory has to travel in the request.
    // The whole session so far comes back as real user/assistant turns (so the
    // model treats it as a conversation it remembers), preceded by one system
    // turn carrying driver mode, earlier report summaries, and recent terminal
    // activity. The current user message is already the last turn in the session.
    private static withMemory(session: Session, reports: Report[], recent: FinishedCommand[], driver: boolean): ChatTurn[]{
        const messages = session.messages.slice(-MEMORY_TURNS);
        const lastUser = [...messages].reverse().find((message) => message.from === 'user');

        const parts: string[] = [];

        if (driver){
            parts.push(
                `You are in driver mode: you control the user's terminal (zsh on macOS).\n` +
                `To run a command, put it on its own line exactly like this:\nRUN: <command>\n` +
                `Only use RUN when the user asks you to do something in the terminal.`
            );
        }

        if (reports.length > 0){
            const memory = reports
                .map((report) => `[${report.at.slice(0, 16).replace('T', ' ')}] ${report.summary}`)
                .join('\n\n');
            parts.push(
                `Background — earlier summarized activity for this session. Context only; ` +
                `do not repeat it unless the user's message is actually asking about it:\n${memory}`
            );
        }

        if (recent.length > 0){
            const activity = recent
                .map((command) => {
                    const output = command.output ? command.output.slice(-OUTPUT_LIMIT) : '(no output)';
                    return `$ ${command.command}  (exit ${command.exitCode})\n${output}`;
                })
                .join('\n\n');
            parts.push(
                `Background — recent terminal commands and their real output, for reference only. ` +
                `The text after each "$" is a shell command the user typed (e.g. "clear", "ls -a"); ` +
                `these are commands, NOT usernames, credentials, or findings. Draw on this only when ` +
                `the user's message is actually about the terminal or these results:\n${activity}`
            );
        }

        parts.push(
            `You remember this whole conversation — the earlier turns below are what was ` +
            `already said in this session, so use them when the user refers back to them. ` +
            `Answer the user's most recent message` +
            (lastUser ? ` ("${lastUser.text.slice(0, 200)}")` : '') +
            `, and only what it asks. If it is a greeting or a question about who you are, ` +
            `simply introduce yourself as Ghost and offer to help — do not report any security ` +
            `findings. Be concise: do not recap every command or explain things the user did not ` +
            `ask about. Never invent vulnerabilities, credentials, usernames, findings, or file ` +
            `contents that are not literally present in the terminal output above. If you lack the ` +
            `information to answer, say so plainly instead of guessing.`
        );

        const turns: ChatTurn[] = [{ role: 'system', content: parts.join('\n\n') }];
        for (const message of messages){
            if (message.from === 'ghost'){
                turns.push({ role: 'assistant', content: message.text });
            } else if (message.from === 'terminal'){
                turns.push({ role: 'user', content: `[${LABEL[message.from]}] ${message.text}` });
            } else {
                turns.push({ role: 'user', content: message.text });
            }
        }
        return turns;
    }
}
