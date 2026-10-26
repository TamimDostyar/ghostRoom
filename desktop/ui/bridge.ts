import type { ChatApi, ConfigApi, TerminalApi } from '../preload'

export class Bridge {
  static readonly terminal = (window as unknown as { terminal: TerminalApi }).terminal
  static readonly chat = (window as unknown as { chat: ChatApi }).chat
  static readonly config = (window as unknown as { config: ConfigApi }).config
}
