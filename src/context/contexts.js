import { createContext, useContext } from 'react';

export const CURRENCIES = ['inr', 'usd', 'eur'];

export const ClientContext = createContext(null);
export const SettingsContext = createContext(null);

export const useClient = () => useContext(ClientContext);
export const useSettings = () => useContext(SettingsContext);
