import { useEffect, useState } from 'react';
import { storageService } from '../services/storageService';

export function useLocalStorage<T>(key: string, initialValue: T) {
  const [value, setValue] = useState<T>(() =>
    storageService.get<T>(key, initialValue)
  );

  useEffect(() => {
    storageService.set<T>(key, value);
  }, [key, value]);

  return [value, setValue] as const;
}
