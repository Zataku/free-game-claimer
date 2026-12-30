const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('watcher', {
  getState: () => ipcRenderer.invoke('get-state'),
  onState: (fn) => ipcRenderer.on('state', (_e, s) => fn(s)),
  onShowNow: (fn) => ipcRenderer.on('show-now', () => fn()),
  onShown: (fn) => ipcRenderer.on('shown', () => fn()),
  windowAction: (action) => ipcRenderer.invoke('window-action', action),
  refresh: () => ipcRenderer.invoke('refresh'),
  openMain: () => ipcRenderer.invoke('open-main'),
  closePopup: () => ipcRenderer.invoke('close-popup'),
  openStore: (key) => ipcRenderer.invoke('open-store', key),
  setClaimed: (key, claimed) => ipcRenderer.invoke('set-claimed', key, claimed),
  openPast: (id) => ipcRenderer.invoke('open-past', id),
  setOwned: (id, owned) => ipcRenderer.invoke('set-owned', id, owned),
  openOrders: () => ipcRenderer.invoke('open-orders'),
  importOrders: (text) => ipcRenderer.invoke('import-orders', text),
  setSetting: (name, on) => ipcRenderer.invoke('set-setting', name, on),
  openFreebies: () => ipcRenderer.invoke('open-freebies'),
  openLuna: () => ipcRenderer.invoke('open-luna'),
  setAutostart: (on) => ipcRenderer.invoke('set-autostart', on),
});
