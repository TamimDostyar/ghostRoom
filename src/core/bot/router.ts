import type { BaseArtificialIntelligence } from './baseai';

export class ModelRouter{
    private models = new Map<string, BaseArtificialIntelligence>();
    private active: BaseArtificialIntelligence;

    constructor(models: BaseArtificialIntelligence[]){
        models.forEach((model) => this.models.set(model.name, model));
        this.active = models[0];
    }

    get current(): BaseArtificialIntelligence{
        return this.active;
    }

    list(): string[]{
        return [...this.models.keys()];
    }

    replace(models: BaseArtificialIntelligence[], preferredName: string): void {
        this.models = new Map(models.map((model) => [model.name, model]));
        this.active = this.models.get(preferredName) ?? models[0];
    }

    switch(name: string): boolean{
        const model = this.models.get(name);
        if (!model){
            return false;
        }
        this.active = model;
        return true;
    }
}
