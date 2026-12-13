import {
  executeSandboxApiRequest,
  isSandboxOnlineMode,
  setServerReportedReadOnly,
} from "./sandboxStore";

let activeAuthToken: string | null = null;

export function setApiAuthToken(token: string | null) {
  activeAuthToken = token;
}

export function getApiAuthToken(): string | null {
  return activeAuthToken;
}

function shouldBypassSandbox(url: string): boolean {
  const path = url.split("?")[0];
  return (
    path.startsWith("/api/maps/") ||
    path === "/api/recommendation" ||
    path === "/api/sandbox/baseline" ||
    path === "/api/health" ||
    path.startsWith("/api/files/")
  );
}

export async function apiRequest<T>(
  url: string,
  options: {
    method?: string;
    body?: unknown;
    token?: string | null;
  } = {},
): Promise<T> {
  if (isSandboxOnlineMode() && !shouldBypassSandbox(url)) {
    return executeSandboxApiRequest<T>(url, {
      method: options.method,
      body: options.body,
    });
  }

  const effectiveToken = options.token ?? activeAuthToken;
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "X-Requested-With": "XMLHttpRequest",
  };
  if (effectiveToken) {
    headers.Authorization = `Bearer ${effectiveToken}`;
  }

  const response = await fetch(url, {
    method: options.method ?? "GET",
    headers,
    credentials: "include",
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const data = (await response.json().catch(() => ({}))) as T & {
    error?: string;
    readOnlyOnline?: boolean;
  };
  if (typeof data.readOnlyOnline === "boolean") {
    setServerReportedReadOnly(data.readOnlyOnline);
    if (data.readOnlyOnline && !shouldBypassSandbox(url)) {
      return executeSandboxApiRequest<T>(url, {
        method: options.method,
        body: options.body,
      });
    }
  }
  if (!response.ok) {
    throw new Error(data.error || `Permintaan gagal (${response.status})`);
  }
  return data;
}
