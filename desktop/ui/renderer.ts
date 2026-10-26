import { Bridge } from './bridge'
import { StatusBar } from './statusBar'
import { ChatPanel } from './chat/chatPanel'
import { Workbench } from './workbench/workbench'
import { ConfigEditor } from './configEditor'

document.body.classList.add(`platform-${Bridge.terminal.platform}`)

const statusBar = new StatusBar()
new ChatPanel(statusBar)
new Workbench(statusBar).start()
new ConfigEditor()
