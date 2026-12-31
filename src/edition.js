// Network entry points only ship with the explicit multiplayer build.
export const multiplayer = import.meta.env.MODE === 'multiplayer'
