import { OllamaIntelligence } from './ai';
import type { FinishedCommand } from '../terminal/shellIntegration';
import type { Session } from '../session/session';

export class GhostAssistant{
    private ollama = new OllamaIntelligence();

    async ask(prompt: string): Promise<string>{
        if (!(await this.ollama.isAvailable())){
            return 'Ollama is not available.';
        }
        try {
            return await this.ollama.runSystemModel(prompt);
        } catch (error) {
            return `Ollama error: ${(error as Error).message}`;
        }
    }

    chat(text: string, session: Session, driver: boolean): Promise<string>{
        const prompt = GhostAssistant.withTerminalContext(text, session);
        return this.ask(driver ? GhostAssistant.withDriver(prompt) : prompt);
    }

    explainFailure(command: FinishedCommand): Promise<string>{
        return this.ask(
            `The user ran this command in their terminal and it failed.\n\n` +
            `Command: ${command.command}\nExit code: ${command.exitCode}\nOutput:\n${command.output}\n\n` +
            `Briefly say what went wrong and give the corrected command. ` +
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

    private static withTerminalContext(text: string, session: Session): string{
        const recent = session.messages.filter((m) => m.from === 'terminal').slice(-10).map((m) => m.text);
        if (recent.length === 0){
            return text;
        }
        return `Recent terminal commands:\n${recent.join('\n')}\n\nUser: ${text}`;
    }
}
