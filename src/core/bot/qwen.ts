import path from "node:path";
import { existsSync } from "node:fs";
import { spawn } from "child_process";
import type { ChildProcess } from "child_process";
import { QWEN_FILE, QWEN_MODEL, QWEN_SERVER, QWEN_URL } from "../configuration/config";
import { BaseArtificialIntelligence } from "./baseai";
import type { GhostModel, Progress } from "./router";

const SERVER_WAIT_SECONDS = 90;
const EXPECTED_LOAD_SECONDS = 30;

export class QwenIntelligence extends BaseArtificialIntelligence implements GhostModel{
    readonly name = QWEN_MODEL;
    private server: ChildProcess | null = null;
    private starting: Promise<boolean> | null = null;
    private onProgress: Progress = () => {};
    readonly modelPath: string;

    constructor(modelsRoot: string){
        super();
        this.modelPath = path.join(modelsRoot, QWEN_FILE);
    }

    hasModel(): boolean{
        return existsSync(this.modelPath);
    }

    async runSystemModel(prompt: string = "Ready?"): Promise<string>{
        const response = await fetch(`${QWEN_URL}/v1/chat/completions`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                messages: [
                    { role: "system", content: await this.readBaseSkill() },
                    { role: "user", content: prompt },
                ],
                chat_template_kwargs: { enable_thinking: false },
            }),
        });
        if (!response.ok) throw new Error(`llama-server ${response.status}`);
        const data = await response.json();
        return data.choices?.[0]?.message?.content ?? "";
    }

    async isAvailable(onProgress: Progress = () => {}): Promise<boolean>{
        if (await this.isRunning()) return true;
        this.onProgress = onProgress;
        this.starting ??= this.start().finally(() => this.starting = null);
        return this.starting;
    }

    private async isRunning(): Promise<boolean>{
        try {
            return (await fetch(`${QWEN_URL}/health`)).ok;
        } catch {
            return false;
        }
    }

    private async start(): Promise<boolean>{
        if (!this.hasModel()) return false;

        if (!this.server || this.server.exitCode !== null){
            const [command, ...args] = QWEN_SERVER;
            this.server = spawn(command, [...args, "-m", this.modelPath], { detached: true, stdio: "ignore" }).on("error", () => {});
            this.server.unref();
        }
        for (let second = 1; second <= SERVER_WAIT_SECONDS; second++){
            await new Promise((resolve) => setTimeout(resolve, 1000));
            if (await this.isRunning()){
                this.onProgress(100);
                return true;
            }
            this.onProgress(Math.min(95, Math.round(second / EXPECTED_LOAD_SECONDS * 100)));
        }
        return false;
    }
}
