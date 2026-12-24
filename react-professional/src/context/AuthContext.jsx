import { useEffect, useState } from "react";
import { onIdTokenChanged, signOut } from "firebase/auth";
import { AuthContext } from "./useAuth.js";
import {
  getFirebaseAuth,
  isFirebaseClientReady,
} from "../config/firebase.js";

function readStoredUser() {
  try {
    const raw = localStorage.getItem("km_user");
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export default function AuthProvider({ children }) {
  const [user, setUser] = useState(readStoredUser);
  const [token, setToken] = useState(
    () => localStorage.getItem("km_token") || "",
  );

  useEffect(() => {
    if (!isFirebaseClientReady()) return;
    const auth = getFirebaseAuth();
    if (!auth) return;

    const unsubscribe = onIdTokenChanged(auth, async (firebaseUser) => {
      const activeProvider = localStorage.getItem("km_auth_provider");
      const currentStoredUser = readStoredUser();

      if (
        firebaseUser &&
        activeProvider === "firebase" &&
        currentStoredUser?.firebaseUid === firebaseUser.uid
      ) {
        const freshToken = await firebaseUser.getIdToken();
        setToken(freshToken);
        localStorage.setItem("km_token", freshToken);
      }
    });

    return () => unsubscribe();
  }, []);

  function saveAuth(nextUser, nextToken, provider = "local") {
    setUser(nextUser);
    setToken(nextToken);
    localStorage.setItem("km_user", JSON.stringify(nextUser));
    localStorage.setItem("km_token", nextToken);
    localStorage.setItem("km_auth_provider", provider);
  }

  function updateStoredUser(nextUser) {
    setUser(nextUser);
    localStorage.setItem("km_user", JSON.stringify(nextUser));
  }

  async function logout() {
    setUser(null);
    setToken("");
    localStorage.removeItem("km_user");
    localStorage.removeItem("km_token");
    localStorage.removeItem("km_auth_provider");
    if (isFirebaseClientReady()) {
      const auth = getFirebaseAuth();
      if (auth) {
        await signOut(auth).catch(() => {});
      }
    }
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: Boolean(token && user),
        saveAuth,
        updateStoredUser,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
