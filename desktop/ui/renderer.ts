import { Bridge } from './bridge'
import { StatusBar } from './statusBar'
import { ChatPanel } from './chat/chatPanel'
import { Workbench } from './workbench/workbench'

document.body.classList.add(`platform-${Bridge.terminal.platform}`)

const statusBar = new StatusBar()
new ChatPanel(statusBar)
new Workbench(statusBar).start()
