export type Progress = (percent: number) => void;

export interface ChatTurn{
    role: 'system' | 'user' | 'assistant';
    content: string;
}

export interface GhostModel{
    readonly name: string;
    runSystemModel(prompt: string): Promise<string>;
    runChat(turns: ChatTurn[]): Promise<string>;
    isAvailable(onProgress?: Progress): Promise<boolean>;
}

export class ModelRouter{
    private models = new Map<string, GhostModel>();
    private active: GhostModel;

    constructor(models: GhostModel[]){
        models.forEach((model) => this.models.set(model.name, model));
        this.active = models[0];
    }

    get current(): GhostModel{
        return this.active;
    }

    list(): string[]{
        return [...this.models.keys()];
    }

    switch(name: string): boolean{
        const model = this.models.get(name);
        if (model) this.active = model;
        return Boolean(model);
    }
}
