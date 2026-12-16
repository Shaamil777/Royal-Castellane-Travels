import "server-only";

import { checkCmsAccess } from "./access";
import { object, uuid } from "./content-validation";
import {
  getActiveSnapshotStatus,
  listPublishableDrafts,
  listSnapshotHistory,
  PublishError,
  publishSnapshot,
  rollbackSnapshot,
  unpublishSnapshot,
  SNAPSHOT_RESOURCES,
  type DraftSelection,
  type PublishDependencies,
  type PublishFailure,
} from "./publish";
import { privateJson, readAdminForm, sameOrigin } from "./request-security";

const MAX_BODY_BYTES = 65536;
const SNAPSHOT_RESOURCE_SET = new Set<string>(SNAPSHOT_RESOURCES);

const ERROR_STATUSES: Readonly<Record<PublishFailure, number>> = {
  invalid: 400,
  unauthenticated: 401,
  forbidden: 403,
  missing: 404,
  conflict: 409,
  unavailable: 503,
};

const PUBLISH_FIELDS = new Set([
  "kind",
  "changeSummary",
  "expectedActiveSnapshotId",
  "expectedRevisions",
  "selectedDrafts",
  "publishAllDrafts",
]);
const ROLLBACK_FIELDS = new Set(["kind", "targetSnapshotId", "changeSummary", "expectedActiveSnapshotId"]);
const UNPUBLISH_FIELDS = new Set(["kind", "changeSummary", "expectedActiveSnapshotId"]);

export type PublishHttpDependencies = PublishDependencies & {
  origin: string | null;
};

type ParsedBody = Record<string, unknown>;

async function readBoundedJson(request: Request): Promise<ParsedBody | null> {
  const advertised = request.headers.get("content-length");
  if (advertised !== null && (!/^\d+$/.test(advertised) || Number(advertised) > MAX_BODY_BYTES)) {
    return null;
  }
  if (!request.body) return null;
  const reader = request.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let bytes = 0;
  let text = "";
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > MAX_BODY_BYTES) {
        await reader.cancel().catch(() => {});
        return null;
      }
      text += decoder.decode(value, { stream: true });
    }
    const parsed: unknown = JSON.parse(text + decoder.decode());
    return object(parsed) ? parsed : null;
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}

async function readMutationPayload(request: Request): Promise<ParsedBody | null> {
  const contentType = request.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  if (contentType === "application/json") {
    return readBoundedJson(request);
  }
  const form = await readAdminForm(request, MAX_BODY_BYTES);
  if (!form) return null;
  const result: ParsedBody = {};
  for (const key of form.keys()) {
    if (Object.hasOwn(result, key) || form.getAll(key).length !== 1) return null;
    result[key] = form.get(key);
  }
  return result;
}

function parseExpectedActiveSnapshotId(value: unknown): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null || value === "") return null;
  if (typeof value === "string" && uuid(value)) return value.toLowerCase();
  throw new PublishError("invalid", "Invalid expected active snapshot identifier.");
}

function parseExpectedRevisionsInput(value: unknown): unknown {
  if (value === undefined || value === null || value === "") return undefined;
  if (typeof value === "string") {
    try {
      return JSON.parse(value);
    } catch {
      throw new PublishError("invalid", "Invalid content revision expectations.");
    }
  }
  return value;
}

function parseSelectedDrafts(value: unknown): DraftSelection[] | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  let raw = value;
  if (typeof raw === "string") {
    try {
      raw = JSON.parse(raw);
    } catch {
      throw new PublishError("invalid", "Invalid draft selection.");
    }
  }
  if (!Array.isArray(raw)) throw new PublishError("invalid", "Invalid draft selection.");
  const out: DraftSelection[] = [];
  for (const item of raw) {
    if (
      !object(item) ||
      typeof item.resource !== "string" ||
      !SNAPSHOT_RESOURCE_SET.has(item.resource) ||
      typeof item.id !== "string" ||
      !uuid(item.id)
    ) {
      throw new PublishError("invalid", "Invalid draft selection entry.");
    }
    out.push({ resource: item.resource as DraftSelection["resource"], id: item.id.toLowerCase() });
  }
  return out;
}

function mapErrorResponse(error: unknown): Response {
  if (error instanceof PublishError) {
    return privateJson(
      { code: error.code, ...(error.detail ? { message: error.detail } : {}) },
      ERROR_STATUSES[error.code],
    );
  }
  return privateJson({ code: "unavailable" }, 503);
}

/**
 * Returns the current active snapshot summary, plus snapshot history for editors and super_admins.
 * Viewers receive only the active snapshot summary; draft content is never returned.
 */
export async function readPublishState(
  deps: Pick<PublishDependencies, "auth" | "server">,
  options: { scope?: "full" | "drafts" } = {},
): Promise<Response> {
  const access = await checkCmsAccess(deps.auth, "cms:read");
  if (access.status === 401) return privateJson({ code: "unauthenticated" }, 401);
  if (access.status === 403) return privateJson({ code: "forbidden" }, 403);
  if (access.status !== 200 || !deps.auth) return privateJson({ code: "unavailable" }, 503);

  const canWrite = access.admin.permissions.includes("content:write");
  try {
    if (options.scope === "drafts") {
      if (!canWrite || !deps.auth.content) return privateJson({ drafts: [] });
      const draftData = await listPublishableDrafts(deps.auth.content).catch(() => ({ drafts: [] }));
      return privateJson({ drafts: draftData.drafts });
    }

    if (!canWrite) {
      const activeSnapshot = await getActiveSnapshotStatus(deps.auth, deps.server, { preAuthorized: true });
      return privateJson({ activeSnapshot });
    }

    const [activeSnapshot, history, draftData] = await Promise.all([
      getActiveSnapshotStatus(deps.auth, deps.server, { preAuthorized: true }),
      listSnapshotHistory(deps.auth, deps.server, { preAuthorized: true }),
      deps.auth.content
        ? listPublishableDrafts(deps.auth.content).catch(() => ({ drafts: [] }))
        : Promise.resolve({ drafts: [] }),
    ]);
    return privateJson({ activeSnapshot, history, drafts: draftData.drafts });
  } catch (error) {
    return mapErrorResponse(error);
  }
}

async function executePublishMutation(
  request: Request,
  deps: PublishHttpDependencies,
  fixedKind?: "publish" | "rollback" | "unpublish",
): Promise<Response> {
  if (!deps.origin) return privateJson({ code: "unavailable" }, 503);
  if (!sameOrigin(request, deps.origin)) return privateJson({ code: "forbidden" }, 403);

  const access = await checkCmsAccess(deps.auth, "content:write");
  if (access.status === 401) return privateJson({ code: "unauthenticated" }, 401);
  if (access.status === 403) return privateJson({ code: "forbidden" }, 403);
  if (access.status !== 200 || !deps.auth) return privateJson({ code: "unavailable" }, 503);

  const body = await readMutationPayload(request);
  if (!body) {
    return privateJson({ code: "invalid", message: "The publish request could not be read." }, 400);
  }

  const rawKind = body.kind;
  const kind = fixedKind ?? rawKind;
  if (fixedKind !== undefined && rawKind !== undefined && rawKind !== fixedKind) {
    return privateJson({ code: "invalid" }, 400);
  }
  if (kind !== "publish" && kind !== "rollback" && kind !== "unpublish") {
    return privateJson({ code: "invalid" }, 400);
  }

  const allowedKeys =
    kind === "publish" ? PUBLISH_FIELDS : kind === "rollback" ? ROLLBACK_FIELDS : UNPUBLISH_FIELDS;
  if (Object.keys(body).some((key) => !allowedKeys.has(key))) {
    return privateJson({ code: "invalid" }, 400);
  }

  try {
    const expectedActiveSnapshotId = parseExpectedActiveSnapshotId(body.expectedActiveSnapshotId);
    if (kind === "publish") {
      const result = await publishSnapshot(deps, {
        changeSummary: body.changeSummary,
        expectedActiveSnapshotId,
        expectedRevisions: parseExpectedRevisionsInput(body.expectedRevisions),
        selectedDrafts: parseSelectedDrafts(body.selectedDrafts),
        publishAllDrafts: body.publishAllDrafts === true || body.publishAllDrafts === "true",
        preAuthorizedActorId: access.admin.id,
      });
      return privateJson(result, 200);
    }

    if (kind === "unpublish") {
      const result = await unpublishSnapshot(deps, {
        changeSummary: body.changeSummary,
        expectedActiveSnapshotId,
        preAuthorizedActorId: access.admin.id,
      });
      return privateJson(result, 200);
    }

    const result = await rollbackSnapshot(deps, {
      targetSnapshotId: body.targetSnapshotId,
      changeSummary: body.changeSummary,
      expectedActiveSnapshotId,
      preAuthorizedActorId: access.admin.id,
    });
    return privateJson(result, 200);
  } catch (error) {
    return mapErrorResponse(error);
  }
}

export async function publishContent(request: Request, deps: PublishHttpDependencies): Promise<Response> {
  return executePublishMutation(request, deps, "publish");
}

export async function rollbackContent(request: Request, deps: PublishHttpDependencies): Promise<Response> {
  return executePublishMutation(request, deps, "rollback");
}

export async function unpublishContent(request: Request, deps: PublishHttpDependencies): Promise<Response> {
  return executePublishMutation(request, deps, "unpublish");
}

export async function handlePublishRequest(request: Request, deps: PublishHttpDependencies): Promise<Response> {
  return executePublishMutation(request, deps);
}
