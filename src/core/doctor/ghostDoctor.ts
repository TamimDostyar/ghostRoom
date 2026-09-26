import { OllamaProbe } from '../configuration/ollamaProbe';
import { MODEL } from '../configuration/config';

// Base for one thing Ghost needs installed. Add a subclass and list it in GhostDoctor to check more.
abstract class Requirement{
    protected probe = new OllamaProbe();

    abstract readonly name: string;
    abstract isInstalled(): Promise<boolean>;
}

class OllamaRequirement extends Requirement{
    readonly name = 'ollama';

    isInstalled(): Promise<boolean>{
        return this.probe.isInstalled();
    }
}

class ModelRequirement extends Requirement{
    readonly name = MODEL;

    isInstalled(): Promise<boolean>{
        return this.probe.hasModel();
    }
}

export class GhostDoctor{
    private requirements: Requirement[] = [new OllamaRequirement(), new ModelRequirement()];

    check(): Promise<string[]>{
        return Promise.all(this.requirements.map(async (requirement) => {
            const state = await requirement.isInstalled() ? 'ok' : 'missing, run: ghost --install-requirements';
            return `${requirement.name} ${state}`;
        }));
    }
}
