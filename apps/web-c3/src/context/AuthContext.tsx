import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { onAuthStateChanged, signInWithEmailAndPassword, signOut, type User } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { auth, db, functions } from '../services/firebase';
import type { RolOperador } from '../types/enums';

interface AuthContextType {
  user: User | null;
  loading: boolean;
  isOperator: boolean;
  claimsReady: boolean;
  rol: RolOperador | null;           // Rol del operador actual
  isAdmin: boolean;                  // Atajo: true si rol === 'ADMIN'
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  loading: true,
  isOperator: false,
  claimsReady: false,
  rol: null,
  isAdmin: false,
  login: async () => {},
  logout: async () => {}
});

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [isOperator, setIsOperator] = useState(false);
  const [claimsReady, setClaimsReady] = useState(false);
  const [rol, setRol] = useState<RolOperador | null>(null);

  useEffect(() => {
    let generation = 0;
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      const currentGeneration = ++generation;
      setLoading(true);
      setIsOperator(false);
      setClaimsReady(false);
      setRol(null);
      setUser(firebaseUser);

      if (firebaseUser) {
        try {
          const operatorDoc = await getDoc(doc(db, 'operadores_c3', firebaseUser.uid));
          if (currentGeneration !== generation) return;
          if (operatorDoc.exists()) {
            const data = operatorDoc.data();
            const authorized = data.activo !== false && ['ADMIN', 'POLICIA', 'SALUD', 'BOMBEROS'].includes(data.rol);
            if (authorized) {
              try {
                const tokenResult = await firebaseUser.getIdTokenResult();
                if (tokenResult.claims?.role !== data.rol) {
                  await httpsCallable(functions, 'sincronizarClaimsSesion')();
                  await firebaseUser.getIdToken(true);
                }
              } catch {
                // Si el endpoint falla temporalmente, aun marcamos claimsReady tras intentar sincronizar.
              }
              if (currentGeneration !== generation) return;
              setIsOperator(true);
              setRol(data.rol as RolOperador);
              setClaimsReady(true);
            } else {
              setIsOperator(false);
              setRol(null);
              setClaimsReady(false);
            }
          } else {
            setIsOperator(false);
            setRol(null);
            setClaimsReady(false);
          }
        } catch {
          if (currentGeneration !== generation) return;
          setIsOperator(false);
          setRol(null);
          setClaimsReady(false);
        }
      } else {
        setIsOperator(false);
        setRol(null);
        setClaimsReady(false);
      }

      if (currentGeneration === generation) {
        setLoading(false);
      }
    });
    return () => { generation++; unsubscribe(); };
  }, []);

  const login = async (email: string, password: string) => {
    const credential = await signInWithEmailAndPassword(auth, email, password);
    try {
      await httpsCallable(functions, 'sincronizarClaimsSesion')();
      await credential.user.getIdToken(true);
    } catch {
      // onAuthStateChanged reintenta la sincronización si el endpoint falla transitoriamente.
    }
  };

  const logout = async () => {
    await signOut(auth);
    setIsOperator(false);
    setClaimsReady(false);
    setRol(null);
  };

  const isAdmin = rol === 'ADMIN';

  return (
    <AuthContext.Provider value={{ user, loading, isOperator, claimsReady, rol, isAdmin, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};
