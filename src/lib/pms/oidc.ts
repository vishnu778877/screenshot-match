import { setTokenProvider } from "./api-client";
let managerPromise: Promise<import("oidc-client-ts").UserManager> | undefined;
export function oidcConfigured() {
  return Boolean(import.meta.env["VITE_OIDC_AUTHORITY"] && import.meta.env["VITE_OIDC_CLIENT_ID"]);
}
export async function getOidcManager() {
  if (!oidcConfigured()) throw new Error("OIDC provider configuration is missing.");
  managerPromise ??= import("oidc-client-ts").then(({ UserManager, WebStorageStateStore }) => {
    const manager = new UserManager({
      authority: import.meta.env["VITE_OIDC_AUTHORITY"],
      client_id: import.meta.env["VITE_OIDC_CLIENT_ID"],
      redirect_uri: `${window.location.origin}/sign-in`,
      post_logout_redirect_uri: `${window.location.origin}/sign-in`,
      response_type: "code",
      scope: "openid profile email",
      userStore: new WebStorageStateStore({ store: window.sessionStorage }),
      automaticSilentRenew: true,
    });
    setTokenProvider(async () => {
      const user = await manager.getUser();
      return user && !user.expired ? user.access_token : null;
    });
    return manager;
  });
  return managerPromise;
}
