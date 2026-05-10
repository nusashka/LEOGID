import { OPENAPI_URL } from '../config';
import { fetchPublicJson } from './http';

export interface OpenApiSchema {
  openapi: string;
  info?: {
    title?: string;
    version?: string;
  };
  paths: Record<string, Record<string, unknown>>;
}

let schemaPromise: Promise<OpenApiSchema> | null = null;

export function loadOpenApiSchema(): Promise<OpenApiSchema> {
  if (!schemaPromise) {
    schemaPromise = fetchPublicJson<OpenApiSchema>(OPENAPI_URL);
  }

  return schemaPromise;
}

export async function ensureOpenApiOperation(path: string, method: string): Promise<void> {
  const schema = await loadOpenApiSchema();
  const operation = schema.paths?.[path]?.[method.toLowerCase()];

  if (!operation) {
    throw new Error(`OpenAPI schema does not describe ${method.toUpperCase()} ${path}`);
  }
}
