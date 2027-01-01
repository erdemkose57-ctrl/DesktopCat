import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('spider', {
  getUsage: () => ipcRenderer.invoke('usage:get'),
  onUsage: (callback) => {
    const listener = (_event, snapshot) => callback(snapshot);
    ipcRenderer.on('usage:snapshot', listener);
    return () => ipcRenderer.removeListener('usage:snapshot', listener);
  },
  setInteractive: (interactive) => ipcRenderer.send('overlay:set-interactive', Boolean(interactive)),
  toggleVisibility: () => ipcRenderer.send('overlay:toggle-visibility')
});
