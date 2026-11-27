export function selectableAlbums(data) {
  return Array.isArray(data?.albums) ? data.albums.filter(album => typeof album?.id === 'string' && typeof album.title === 'string') : [];
}
