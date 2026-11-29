import { createContext, useContext } from "react";

// who the signed-in admin is and what their role allows
export const AdminCtx = createContext({ me: null, can: () => false });
export const useAdmin = () => useContext(AdminCtx);

export const makeCan = (me) => (module, action = "view") => !!me && (me.isSuper || !!me.perms?.[module]?.includes(action));

// shows children only when the role allows it
export function Can({ module, action = "view", children, fallback = null }) {
  const { can } = useAdmin();
  return can(module, action) ? children : fallback;
}
