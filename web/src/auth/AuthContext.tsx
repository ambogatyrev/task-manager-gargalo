import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import {
  isSignInWithEmailLink,
  onIdTokenChanged,
  sendSignInLinkToEmail,
  signInWithEmailLink,
  signOut,
  type User,
} from "firebase/auth";
import { doc, onSnapshot } from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { auth, db, fns } from "../firebase";
import type { Role, UserStatus } from "../types";

const bootstrapUser = httpsCallable(fns, "onUserCreate");

interface AuthCtx {
  user: User | null;
  role: Role | null;
  status: UserStatus | null;
  loading: boolean;
  sendLink: (email: string) => Promise<void>;
  completeSignIn: () => Promise<User | null>;
  logout: () => Promise<void>;
}

const Ctx = createContext<AuthCtx | null>(null);
const EMAIL_KEY = "tm.signin.email";

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<Role | null>(null);
  const [status, setStatus] = useState<UserStatus | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    return onIdTokenChanged(auth, async (u) => {
      setUser(u);
      if (u) {
        let tok = await u.getIdTokenResult();
        // Bootstrap on first sign-in: claims will be missing.
        if (!tok.claims.role) {
          try {
            await bootstrapUser({});
            await u.getIdToken(true);
            tok = await u.getIdTokenResult();
          } catch (e) {
            console.error("Bootstrap failed", e);
          }
        }
        setRole((tok.claims.role as Role) ?? null);
        setStatus((tok.claims.status as UserStatus) ?? null);
      } else {
        setRole(null);
        setStatus(null);
      }
      setLoading(false);
    });
  }, []);

  // Subscribe to user doc to pick up admin-driven role/status changes immediately.
  useEffect(() => {
    if (!user) return;
    return onSnapshot(doc(db, `users/${user.uid}`), async (snap) => {
      const data = snap.data();
      if (!data) return;
      // If claims drift from the doc, force a token refresh.
      const tok = await user.getIdTokenResult();
      if (tok.claims.role !== data.role || tok.claims.status !== data.status) {
        await user.getIdToken(true);
        const fresh = await user.getIdTokenResult();
        setRole((fresh.claims.role as Role) ?? null);
        setStatus((fresh.claims.status as UserStatus) ?? null);
      }
    });
  }, [user]);

  async function sendLink(email: string) {
    const url = window.location.origin + "/login";
    await sendSignInLinkToEmail(auth, email, { url, handleCodeInApp: true });
    window.localStorage.setItem(EMAIL_KEY, email);
  }

  async function completeSignIn() {
    if (!isSignInWithEmailLink(auth, window.location.href)) return null;
    let email = window.localStorage.getItem(EMAIL_KEY);
    if (!email) email = window.prompt("Confirm your email") ?? "";
    if (!email) return null;
    const cred = await signInWithEmailLink(auth, email, window.location.href);
    window.localStorage.removeItem(EMAIL_KEY);
    return cred.user;
  }

  async function logout() {
    await signOut(auth);
  }

  return (
    <Ctx.Provider value={{ user, role, status, loading, sendLink, completeSignIn, logout }}>
      {children}
    </Ctx.Provider>
  );
}

export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error("AuthProvider missing");
  return v;
}
