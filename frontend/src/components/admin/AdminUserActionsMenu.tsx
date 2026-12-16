import { createPortal } from 'react-dom';
import {
  MoreHorizontal,
  Pencil,
  Trash2,
  UserCheck,
  UserRound,
  UserX,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

export type AdminUserAction = 'details' | 'edit' | 'activate' | 'deactivate' | 'delete';

export function AdminUserActionsMenu({
  isActive,
  isCurrentUser,
  onAction,
}: {
  isActive: boolean;
  isCurrentUser: boolean;
  onAction: (action: AdminUserAction) => void;
}) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const firstItemRef = useRef<HTMLButtonElement>(null);
  const [position, setPosition] = useState<{ top: number; left: number } | null>(null);

  useEffect(() => {
    if (!position) return;
    function dismissOnKey(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setPosition(null);
        triggerRef.current?.focus();
      }
    }
    function dismissOnPointer(event: MouseEvent) {
      if (!menuRef.current?.contains(event.target as Node) && !triggerRef.current?.contains(event.target as Node)) {
        setPosition(null);
      }
    }
    function dismissOnViewportChange() {
      setPosition(null);
    }
    document.addEventListener('mousedown', dismissOnPointer);
    document.addEventListener('keydown', dismissOnKey);
    window.addEventListener('resize', dismissOnViewportChange);
    window.addEventListener('scroll', dismissOnViewportChange, true);
    firstItemRef.current?.focus();
    return () => {
      document.removeEventListener('mousedown', dismissOnPointer);
      document.removeEventListener('keydown', dismissOnKey);
      window.removeEventListener('resize', dismissOnViewportChange);
      window.removeEventListener('scroll', dismissOnViewportChange, true);
    };
  }, [position]);

  function toggleMenu() {
    if (position) {
      setPosition(null);
      return;
    }
    const bounds = triggerRef.current?.getBoundingClientRect();
    if (!bounds) return;
    setPosition({
      top: Math.min(bounds.bottom + 5, window.innerHeight - 190),
      left: Math.max(8, Math.min(bounds.right - 190, window.innerWidth - 198)),
    });
  }

  function choose(action: AdminUserAction) {
    setPosition(null);
    onAction(action);
  }

  return (
    <>
      <button
        aria-expanded={Boolean(position)}
        aria-haspopup="menu"
        aria-label="User actions"
        className="admin-user-menu-trigger"
        onClick={toggleMenu}
        ref={triggerRef}
        type="button"
      >
        <MoreHorizontal aria-hidden="true" size={19} />
      </button>
      {position && createPortal(
        <div
          aria-label="User actions"
          className="admin-user-actions-menu"
          onKeyDown={(event) => {
            if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
              event.preventDefault();
              const items = [...(menuRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]') ?? [])];
              const currentIndex = items.indexOf(document.activeElement as HTMLButtonElement);
              const increment = event.key === 'ArrowDown' ? 1 : -1;
              items[(currentIndex + increment + items.length) % items.length]?.focus();
            }
          }}
          ref={menuRef}
          role="menu"
          style={{ top: position.top, left: position.left }}
        >
          <button className="admin-user-action admin-user-action--neutral" onClick={() => choose('details')} ref={firstItemRef} role="menuitem" type="button">
            <UserRound aria-hidden="true" size={15} /> View Details
          </button>
          <button aria-disabled={isCurrentUser} className="admin-user-action admin-user-action--blue" onClick={() => choose('edit')} role="menuitem" type="button" title={isCurrentUser ? 'Your own administrator role cannot be changed.' : undefined}>
            <Pencil aria-hidden="true" size={15} /> Edit Role
          </button>
          {!isCurrentUser && <button className={`admin-user-action ${isActive ? 'admin-user-action--orange' : 'admin-user-action--green'}`} onClick={() => choose(isActive ? 'deactivate' : 'activate')} role="menuitem" type="button">
            {isActive ? <UserX aria-hidden="true" size={15} /> : <UserCheck aria-hidden="true" size={15} />}
            {isActive ? 'Deactivate Account' : 'Activate Account'}
          </button>}
          {!isCurrentUser && <>
            <span aria-hidden="true" className="admin-user-action-divider" />
            <button className="admin-user-action admin-user-action--red" onClick={() => choose('delete')} role="menuitem" type="button">
              <Trash2 aria-hidden="true" size={15} /> Delete Permanently
            </button>
          </>}
        </div>,
        document.body,
      )}
    </>
  );
}