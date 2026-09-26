import { app } from 'electron'
import { GhostRoomApp } from './main/ghostRoomApp'

// Apps launched from Finder get a minimal PATH; add Homebrew so ollama and friends are found.
process.env.PATH = ['/opt/homebrew/bin', '/usr/local/bin', process.env.PATH].join(':')

const ghostRoom = new GhostRoomApp()
app.whenReady().then(() => ghostRoom.start())
app.on('window-all-closed', () => app.quit())
