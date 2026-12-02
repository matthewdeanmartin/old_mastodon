import { useHovering } from 'mastodon/hooks/useHovering';
import { autoPlayGif } from 'mastodon/initial_state';
import { assetHost } from 'mastodon/utils/config';

// Images such as /loading.gif live beside this app, not at the site root.
const fromAssetHost = (path: string) =>
  path.startsWith('/') && !path.startsWith('//') ? `${assetHost}${path}` : path;

export const GIF: React.FC<{
  src: string;
  staticSrc: string;
  className?: string;
  animate?: boolean;
}> = ({ src, staticSrc, className, animate = autoPlayGif }) => {
  const { hovering, handleMouseEnter, handleMouseLeave } = useHovering(animate);

  return (
    <img
      className={className}
      src={fromAssetHost(hovering || animate ? src : staticSrc)}
      alt=''
      role='presentation'
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    />
  );
};
