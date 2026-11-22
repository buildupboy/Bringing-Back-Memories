const TUTORIAL_KEY = 're.album.tutorial.completed';

export function hasCompletedAlbumTutorial() {
  try {
    return window.localStorage.getItem(TUTORIAL_KEY) === 'true';
  } catch {
    return false;
  }
}

export function completeAlbumTutorial() {
  try {
    window.localStorage.setItem(TUTORIAL_KEY, 'true');
  } catch {
    // 저장을 사용할 수 없는 브라우저에서는 다음 방문에 다시 안내한다.
  }
}
