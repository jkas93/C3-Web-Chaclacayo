import { useEffect, useState } from 'react';
import { collection, onSnapshot, query, orderBy, limit } from 'firebase/firestore';
import { db } from '../services/firebase';
import type { Usuario } from '../types/Usuario';

export type { Usuario } from '../types/Usuario';

const USUARIOS_LIMIT = 200;

export const useUsuarios = () => {
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const q = query(collection(db, 'usuarios'), orderBy('creadoEnMs', 'desc'), limit(USUARIOS_LIMIT));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const data = snapshot.docs.map(doc => ({
          uid: doc.id,
          ...doc.data()
        } as Usuario));
        setUsuarios(data);
        setLoading(false);
        setError(null);
      },
      () => {
        setError('No se pudo cargar el padrón de vecinos.');
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, []);

  return { usuarios, loading, error, truncated: usuarios.length >= USUARIOS_LIMIT };
};
