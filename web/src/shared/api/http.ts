export class ApiError extends Error {
  constructor(public readonly response: Response) {
    super(`HTTP ${response.status}`);
  }
}

export async function apiRequest(
  path: string,
  init?: RequestInit,
): Promise<Response> {
  const url = `/api${path}`;
  const response =
    init === undefined ? await fetch(url) : await fetch(url, init);
  if (!response.ok) throw new ApiError(response);
  return response;
}

export async function apiRequestJson<T>(
  path: string,
  init?: RequestInit,
): Promise<T> {
  const response = await apiRequest(path, init);
  return response.json() as Promise<T>;
}
