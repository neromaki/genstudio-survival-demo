// Stub useAuth hook — not used in this prototype
export function useAuth() {
  return { loading: false, user: null as { name: string; email: string } | null, logout: () => {} };
}
