import type { ModelRouter } from './router';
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
        const prompt = GhostAssistant.withMemory(session, reports, recent);
        return this.ask(driver ? GhostAssistant.withDriver(prompt) : prompt);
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
            `You are keeping a running report for a security assessment / CTF.\n` +
            `Below are the terminal commands and their output since the last report.\n` +
            `Summarize what was attempted and what was learned. Note any vulnerabilities found, ` +
            `flags or credentials captured, and how they were obtained (e.g. "captured FLAG by doing Z"). ` +
            `Be concise and factual; if nothing notable happened, say so.\n\n${activity}`
        );
    }

    private static withDriver(prompt: string): string{
        return `You are in driver mode: you control the user's terminal (zsh on macOS).\n` +
            `To run a command, put it on its own line exactly like this:\nRUN: <command>\n` +
            `Only use RUN when the user asks you to do something in the terminal.\n\n${prompt}`;
    }

    // Ghost is stateless per request, so its memory has to travel in the prompt.
    // Older, already-flushed activity comes back as report summaries; the recent
    // back-and-forth (what the user and Ghost said, and terminal activity) comes
    // back as the transcript. The current user message is already the last turn.
    private static withMemory(session: Session, reports: Report[], recent: FinishedCommand[]): string{
        const parts: string[] = [];

        if (reports.length > 0){
            const memory = reports
                .map((report) => `[${report.at.slice(0, 16).replace('T', ' ')}] ${report.summary}`)
                .join('\n\n');
            parts.push(`Earlier in this investigation (summarized memory):\n${memory}`);
        }

        if (recent.length > 0){
            const activity = recent
                .map((command) => {
                    const output = command.output ? command.output.slice(-OUTPUT_LIMIT) : '(no output)';
                    return `$ ${command.command}  (exit ${command.exitCode})\n${output}`;
                })
                .join('\n\n');
            parts.push(
                `Recent terminal commands and their actual output. This is the real data ` +
                `from the user's terminal, including file contents printed by commands like cat. ` +
                `Use it to answer; do not guess or invent file contents you were not shown:\n${activity}`
            );
        }

        const transcript = session.messages
            .slice(-MEMORY_TURNS)
            .map((message) => `${LABEL[message.from]}: ${message.text}`)
            .join('\n');
        parts.push(`Conversation so far:\n${transcript}`);

        parts.push(
            `Answer the user's most recent message above, and only what it asks. Be concise: ` +
            `do not recap every command or explain things the user did not ask about. If you ` +
            `lack the information to answer, say so plainly instead of guessing.`
        );

        return parts.join('\n\n');
    }
}
