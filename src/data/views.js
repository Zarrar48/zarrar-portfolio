// Places in the air with something to watch. The raven flies there, and a short film begins.
export const views = [
  { id: 'view-court', tint: '#ffcf8a', name: 'The king’s court', text: 'The throne, and everyone who came to see it.' },
  { id: 'view-horn', tint: '#ffb35c', name: 'The horn of the watch', text: 'Down the Bifrost, and through the doors of the first hall.' },
  { id: 'view-gate', tint: '#a9d8ff', name: 'The stone gate', text: 'Seven realms lie behind it, one below the other.' },
  { id: 'view-ship', tint: '#ff8f6b', name: 'The cloud ship', text: 'It sails round the tree, and never has to land.' },
  { id: 'view-wyrm', tint: '#6fe3bd', name: 'The serpent', text: 'It keeps the Bifrost company. Fly slowly.' },
  { id: 'view-well', tint: '#8fe6d8', name: 'The well at the root', text: 'Where the tree drinks, far below the last realm.' },
]
export const viewing = Object.fromEntries(views.map((w) => [w.id, w]))
