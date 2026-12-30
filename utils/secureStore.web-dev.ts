// Development web preview only. Native builds use the real expo-secure-store.
const store = () => (__DEV__ ? window.localStorage : undefined);
export const getItemAsync = async (key: string) => store()?.getItem(key) ?? null;
export const setItemAsync = async (key: string, value: string) => { store()?.setItem(key, value); };
export const deleteItemAsync = async (key: string) => { store()?.removeItem(key); };
