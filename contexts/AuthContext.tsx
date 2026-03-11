import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  ReactNode,
} from "react";
import { onAuthStateChanged, User } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { auth, db } from "../firebaseConfig";

/* ===================== TYPES ===================== */

interface AuthContextType {
  user: User | null;
  userRole: string | null;
  loading: boolean;
}

/* ===================== CONTEXT ===================== */

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return context;
};

/* ===================== PROVIDER ===================== */

interface AuthProviderProps {
  children: ReactNode;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [userRole, setUserRole] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      // 🔴 NOT LOGGED IN
      if (!firebaseUser) {
        setUser(null);
        setUserRole(null);
        setLoading(false);
        return;
      }

      // ✅ USER LOGGED IN
      setUser(firebaseUser);

      try {
        // 🔁 FETCH ROLE FROM FIRESTORE
        const snap = await getDoc(doc(db, "users", firebaseUser.uid));

        if (snap.exists()) {
          // role must be one of:
          // customer | manager | food_manager | delivery | admin
          setUserRole(snap.data()?.role ?? "customer");
        } else {
          // new self-registered user → customer
          setUserRole("customer");
        }
      } catch (error) {
        console.warn("Failed to fetch user role, defaulting to customer");
        setUserRole("customer");
      } finally {
        // ✅ STOP LOADING ONLY AFTER ROLE IS DECIDED
        setLoading(false);
      }
    });

    return unsubscribe;
  }, []);

  return (
    <AuthContext.Provider value={{ user, userRole, loading }}>
      {children}
    </AuthContext.Provider>
  );
};

export default AuthProvider;
