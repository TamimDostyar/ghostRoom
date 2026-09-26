import { StatusBar } from './statusBar'
import { ChatPanel } from './chat/chatPanel'
import { Workbench } from './workbench/workbench'

const statusBar = new StatusBar()
new ChatPanel(statusBar)
new Workbench(statusBar).start()
