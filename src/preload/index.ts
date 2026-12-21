import { contextBridge, ipcRenderer, webUtils } from 'electron'

contextBridge.exposeInMainWorld('blocks', {
  platform: process.platform,
  call: (name: string, args: unknown[]) => ipcRenderer.invoke('call', name, args),
  onEvent: (fn: (event: string, data: unknown) => void) => {
    ipcRenderer.on('event', (_e, event, data) => fn(event, data))
  },
  pathOf: (f: File) => webUtils.getPathForFile(f)
})
