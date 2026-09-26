import type { ChatTurn } from './baseai';
import type { FinishedCommand } from '../terminal/shellIntegration';
import type { Session } from '../session/session';
import type { Report } from '../report/report';

export interface ChatContext{
    session: Session,
    driver: boolean,
    reports: Report[],
    recentCommands: FinishedCommand[],
}

// Turns a session and what happened in the terminal into the turns sent to the model:
// one system message with instructions and background, then the conversation itself.
export class ChatPrompt{
    private static readonly MEMORY_TURNS = 40;
    private static readonly OUTPUT_LIMIT = 1500;
    private static readonly QUOTE_LIMIT = 200;

    constructor(private context: ChatContext){}

    toTurns(): ChatTurn[]{
        return [{ role: 'system', content: this.systemMessage() }, ...this.historyTurns()];
    }

    private get recentMessages(){
        return this.context.session.messages.slice(-ChatPrompt.MEMORY_TURNS);
    }

    private systemMessage(): string{
        const parts = [
            this.driverInstructions(),
            this.reportsBackground(),
            this.terminalBackground(),
            this.answerInstructions(),
        ];
        return parts.filter((part) => part !== null).join('\n\n');
    }

    private driverInstructions(): string | null{
        if (!this.context.driver){
            return null;
        }
        return `You are in driver mode: you control the user's terminal (zsh on macOS).\n` +
            `To run a command, put it on its own line exactly like this:\nRUN: <command>\n` +
            `Only use RUN when the user asks you to do something in the terminal.`;
    }

    private reportsBackground(): string | null{
        if (this.context.reports.length === 0){
            return null;
        }
        const memory = this.context.reports
            .map((report) => `[${report.at.slice(0, 16).replace('T', ' ')}] ${report.summary}`)
            .join('\n\n');
        return `Background — earlier summarized activity for this session. Context only; ` +
            `do not repeat it unless the user's message is actually asking about it:\n${memory}`;
    }

    private terminalBackground(): string | null{
        if (this.context.recentCommands.length === 0){
            return null;
        }
        const activity = this.context.recentCommands
            .map((command) => {
                const output = command.output ? command.output.slice(-ChatPrompt.OUTPUT_LIMIT) : '(no output)';
                return `$ ${command.command}  (exit ${command.exitCode})\n${output}`;
            })
            .join('\n\n');
        return `Background — recent terminal commands and their real output, for reference only. ` +
            `The text after each "$" is a shell command the user typed (e.g. "clear", "ls -a"); ` +
            `these are commands, NOT usernames, credentials, or findings. Draw on this only when ` +
            `the user's message is actually about the terminal or these results:\n${activity}`;
    }

    private answerInstructions(): string{
        const lastUser = [...this.recentMessages].reverse().find((message) => message.from === 'user');
        const quote = lastUser ? ` ("${lastUser.text.slice(0, ChatPrompt.QUOTE_LIMIT)}")` : '';
        return `You remember this whole conversation — the earlier turns below are what was ` +
            `already said in this session, so use them when the user refers back to them. ` +
            `Answer the user's most recent message${quote}, and only what it asks. If it is a ` +
            `greeting or a question about who you are, simply introduce yourself as Ghost and offer ` +
            `to help — do not report any security findings. Be concise: do not recap every command ` +
            `or explain things the user did not ask about. Never invent vulnerabilities, credentials, ` +
            `usernames, findings, or file contents that are not literally present in the terminal ` +
            `output above. If you lack the information to answer, say so plainly instead of guessing.`;
    }

    private historyTurns(): ChatTurn[]{
        return this.recentMessages.map((message): ChatTurn => {
            if (message.from === 'ghost'){
                return { role: 'assistant', content: message.text };
            }
            if (message.from === 'terminal'){
                return { role: 'user', content: `[Terminal] ${message.text}` };
            }
            return { role: 'user', content: message.text };
        });
    }
}
