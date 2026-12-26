// Places in the air with something to watch. The raven flies there, and a short film begins.
// sit: no film. The raven sits down, and the visitor looks around as long as they like.
export const views = [
  { id: 'view-court', tint: '#ffcf8a', name: 'The king’s court', text: 'The throne, the anvil, and the king between them.' },
  { id: 'view-horn', tint: '#ffb35c', name: 'The horn of the watch', text: 'Down the Bifrost, and through the doors of the first hall.' },
  { id: 'view-gate', tint: '#a9d8ff', name: 'The stone gate', text: 'Behind it stands the World Tree, with a realm on every bough.' },
  { id: 'view-ship', tint: '#ff8f6b', name: 'The cloud ship', text: 'It sails past the tree, and never has to land.' },
  { id: 'view-wyrm', tint: '#6fe3bd', name: 'The serpent', text: 'It keeps the Bifrost company. Fly slowly.' },
  { id: 'view-well', tint: '#8fe6d8', name: 'The well at the root', text: 'Where the tree drinks, far below the last realm.' },
  { id: 'view-crown', tint: '#d6e79a', name: 'The crown of the World Tree', text: 'A bare bough over the whole world. Sit down and look around.', sit: true },
]
export const viewing = Object.fromEntries(views.map((w) => [w.id, w]))
