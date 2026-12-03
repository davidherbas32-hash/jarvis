// Placeholder preload script. Jarvis's desktop shell is just a
// BrowserWindow loading its own local server over plain HTTP, so there is
// no native functionality to bridge into the renderer yet. Kept as an
// explicit, empty preload so future IPC exposure (via contextBridge) has
// an obvious home without touching main.cjs.
