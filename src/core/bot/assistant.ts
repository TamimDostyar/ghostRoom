import { ChatPrompt } from './chatPrompt';
import type { ChatContext } from './chatPrompt';
import type { BaseArtificialIntelligence } from './baseai';
import type { ModelRouter } from './router';
import type { FinishedCommand } from '../terminal/shellIntegration';

export interface Status{
    label: string,
}

type StatusListener = (status: Status | null) => void;

// Everything Ghost says goes through here: it checks the model is up, shows a "thinking" status
// while it works, and turns model errors into a readable reply instead of throwing.
export class GhostAssistant{
    private statusListener: StatusListener = () => {};

    constructor(private router: ModelRouter){}

    onStatus(listener: StatusListener): void{
        this.statusListener = listener;
    }

    async load(): Promise<boolean>{
        const ready = await this.router.current.isAvailable();
        this.statusListener(null);
        return ready;
    }

    chat(context: ChatContext): Promise<string>{
        const turns = new ChatPrompt(context).toTurns();
        return this.respond((model) => model.runChat(turns));
    }

    explainFailure(command: FinishedCommand): Promise<string>{
        return this.respond((model) => model.runPrompt(
            `The user ran this command in their terminal and it failed.\n\n` +
            `Command: ${command.command}\nExit code: ${command.exitCode}\nOutput:\n${command.output}\n\n` +
            `Briefly say what went wrong and give the corrected command. Keep it super short, one line command and 1 - 2 sentences only feedback. ` +
            `Put the corrected command in a bash code block. ` +
            `If it looks like a typo, give the command they most likely meant.`
        ));
    }

    summarize(activity: string): Promise<string>{
        return this.respond((model) => model.runPrompt(
            `You are keeping a strictly factual running log for an authorized security assessment.\n` +
            `Below are the terminal commands and their real output since the last report.\n` +
            `Summarize only what actually happened, using only the output shown. Words like "clear", ` +
            `"ls", or "cd" are shell commands, not usernames, credentials, or findings. Do NOT invent ` +
            `vulnerabilities, credentials, usernames, or findings, and only mention a flag, credential, ` +
            `or vulnerability if it appears verbatim in the output above. Be concise. If nothing ` +
            `notable happened, reply with exactly "No notable activity." and nothing else.\n\n${activity}`
        ));
    }

    private async respond(ask: (model: BaseArtificialIntelligence) => Promise<string>): Promise<string>{
        const model = this.router.current;
        if (!(await this.load())){
            return `${model.name} is not available. Run ghost --doctor`;
        }
        this.statusListener({ label: 'Ghost thinking' });
        try {
            return await ask(model);
        } catch (error) {
            return `${model.name} error: ${(error as Error).message}`;
        } finally {
            this.statusListener(null);
        }
    }
}
