import { app } from 'electron'
import { GhostRoomApp } from './main/ghostRoomApp'
import { LoginEnvironment } from '../src/core/terminal/loginEnvironment'

const loginEnvironment = new LoginEnvironment().apply()
const ghostRoom = new GhostRoomApp()

app.whenReady()
  .then(() => loginEnvironment)
  .then(() => ghostRoom.start())
app.on('window-all-closed', () => app.quit())
