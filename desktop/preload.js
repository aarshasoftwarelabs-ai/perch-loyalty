const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('perchDesktop', {
  isDesktop: true,
  platform: process.platform,
});
