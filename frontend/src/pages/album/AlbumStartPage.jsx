import { Navigate } from 'react-router-dom';
import { hasCompletedAlbumTutorial } from './albumOnboarding.js';

export default function AlbumStartPage() {
  return <Navigate to={hasCompletedAlbumTutorial() ? '/album/method' : '/album/tutorial'} replace />;
}
