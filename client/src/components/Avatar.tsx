import { initials } from '../lib/format';
import type { User } from '../lib/types';

/** The user's profile picture, or their initials on United red if they haven't added one. */
export function Avatar({
  user,
  className = 'h-8 w-8 text-xs rounded-lg',
}: {
  user: Pick<User, 'name' | 'avatarUrl'>;
  className?: string;
}) {
  if (user.avatarUrl) {
    return <img src={user.avatarUrl} alt="" className={`shrink-0 object-cover ${className}`} />;
  }
  return (
    <span className={`flex shrink-0 items-center justify-center bg-[#da291c] font-bold text-white ${className}`}>
      {initials(user.name)}
    </span>
  );
}
