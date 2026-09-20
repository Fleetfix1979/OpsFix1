export function useAuth() {
  return {
    userId: "mock-browser-user",
    isLoaded: true,
    isSignedIn: true,
    getToken: async () => null,
  };
}
export function useClerk() {
  return { signOut: async () => {} };
}