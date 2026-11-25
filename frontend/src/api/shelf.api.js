import { client } from './client.js';

export const shelfKeys = { selectableAlbums: () => ['shelf', 'selectable-albums'] };
export function fetchSelectableAlbums() { return client.get('/memory-albums'); }
