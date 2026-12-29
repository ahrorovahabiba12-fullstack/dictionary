import { createContext, type Dispatch, type SetStateAction } from "react";

export interface IAuthContext {
    isAuthenticated: boolean;
    setIsAuthenticated: Dispatch<SetStateAction<boolean>>;
    role: string | null;
    setRole: Dispatch<SetStateAction<string | null>>;
}

export const AuthContext = createContext<IAuthContext>({
    isAuthenticated: false,
    setIsAuthenticated: () => null,
    role: null,
    setRole: () => null
});