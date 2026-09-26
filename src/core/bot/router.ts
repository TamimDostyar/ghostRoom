import type { BaseArtificialIntelligence } from './baseai';

// Holds every model Ghost knows about and which one is in use.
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

    switch(name: string): boolean{
        const model = this.models.get(name);
        if (!model){
            return false;
        }
        this.active = model;
        return true;
    }
}
