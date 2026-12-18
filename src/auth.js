// Shared browser-side auth helpers built on Netlify Identity.
// Passwords are sent only to the Identity service over HTTPS; nothing secret lives in this file.
import {
  AuthError,
  MissingIdentityError,
  getUser,
  handleAuthCallback,
  logout,
  refreshSession,
} from "@netlify/identity";

const REMEMBER_KEY = "tg_remember";
const TAB_KEY = "tg_tab_alive";
const channel = "BroadcastChannel" in window ? new BroadcastChannel("tg-session") : null;

channel?.addEventListener("message", (e) => {
  if (e.data === "ping" && sessionStorage.getItem(TAB_KEY)) channel.postMessage("pong");
});

/** Records the "Remember me" choice for the session that was just created. */
export function rememberSession(remember) {
  localStorage.setItem(REMEMBER_KEY, remember ? "1" : "0");
  sessionStorage.setItem(TAB_KEY, "1");
}

/**
 * When the user chose not to be remembered, end the session once the browser has been closed:
 * a fresh tab with no other open TikGrow tabs means the previous browsing session is over.
 */
async function enforceRememberChoice() {
  if (sessionStorage.getItem(TAB_KEY)) return;
  if (localStorage.getItem(REMEMBER_KEY) !== "0") {
    sessionStorage.setItem(TAB_KEY, "1");
    return;
  }
  const otherTabOpen = await new Promise((done) => {
    if (!channel) return done(false);
    const onMsg = (e) => e.data === "pong" && finish(true);
    const finish = (v) => {
      channel.removeEventListener("message", onMsg);
      done(v);
    };
    channel.addEventListener("message", onMsg);
    channel.postMessage("ping");
    setTimeout(() => finish(false), 250);
  });
  if (otherTabOpen) {
    sessionStorage.setItem(TAB_KEY, "1");
    return;
  }
  try {
    await logout();
  } catch {
    /* already signed out */
  }
  localStorage.removeItem(REMEMBER_KEY);
}

let ready;
/**
 * Runs once per page: processes email-link callbacks (confirmation, password recovery),
 * applies the remember-me choice, and resolves to the current user (or null).
 */
export function initAuth() {
  ready ??= (async () => {
    let callback = null;
    try {
      callback = await handleAuthCallback();
    } catch (err) {
      sessionStorage.setItem("tg_flash", friendlyError(err, "That link is invalid or has expired. Please request a new one."));
    }
    if (callback?.type === "recovery") {
      rememberSession(false);
      location.replace("/reset-password/");
      return new Promise(() => {});
    }
    if (callback?.type === "confirmation" || callback?.type === "oauth") {
      rememberSession(true);
      location.replace("/dashboard/?welcome=1");
      return new Promise(() => {});
    }
    if (callback?.type === "email_change") sessionStorage.setItem("tg_flash", "Your email address was updated.");
    await enforceRememberChoice();
    return getUser();
  })();
  return ready;
}

export async function signOut() {
  try {
    await logout();
  } finally {
    localStorage.removeItem(REMEMBER_KEY);
    sessionStorage.removeItem(TAB_KEY);
    channel?.postMessage("logout");
  }
}

/** Takes a one-time message stored before a redirect. */
export function takeFlash() {
  const msg = sessionStorage.getItem("tg_flash");
  if (msg) sessionStorage.removeItem("tg_flash");
  return msg;
}

export function friendlyError(err, fallback = "Something went wrong. Please try again.") {
  if (err instanceof MissingIdentityError) return "Accounts are not available on this preview yet. Please try again shortly.";
  if (err instanceof AuthError) {
    const msg = (err.message || "").toLowerCase();
    if (msg.includes("email not confirmed")) return "Please confirm your email first — check your inbox for the confirmation link.";
    if (msg.includes("already registered") || msg.includes("already been registered") || msg.includes("already exists"))
      return "An account with this email already exists. Try logging in instead.";
    switch (err.status) {
      case 400:
      case 401:
        return msg.includes("invalid") ? "Incorrect email or password." : err.message || fallback;
      case 403:
        return "New registrations are currently closed.";
      case 422:
        return msg.includes("password") ? "Please choose a stronger password (at least 8 characters)." : "Please check the details you entered.";
      case 429:
        return "Too many attempts. Please check your inbox for an earlier email, or try again in a few minutes.";
      default:
        return err.message || fallback;
    }
  }
  return fallback;
}

export function displayName(user) {
  return (user?.name || user?.userMetadata?.full_name || user?.email?.split("@")[0] || "Creator").toString();
}

export function initials(name) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("") || "T";
}

/** Calls a TikGrow API route with the session cookie. Redirects to login when the session has ended. */
export async function api(path, { method = "GET", body } = {}) {
  await refreshSession().catch(() => null);
  const res = await fetch(path, {
    method,
    credentials: "same-origin",
    headers: body ? { "Content-Type": "application/json" } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  let data = null;
  try {
    data = await res.json();
  } catch {
    /* empty body */
  }
  if (res.status === 401) {
    const err = new Error(data?.error || "Please log in to continue.");
    err.status = 401;
    throw err;
  }
  if (!res.ok) throw new Error(data?.error || "Something went wrong. Please try again.");
  return data;
}

/** Only allow same-site relative redirects after login. */
export function safeNext(fallback = "/dashboard/") {
  const next = new URLSearchParams(location.search).get("next");
  return next && next.startsWith("/") && !next.startsWith("//") ? next : fallback;
}
