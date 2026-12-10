import assert from "node:assert/strict";

export const snapshotBucket = "cms-snapshots-test";

export function serveSnapshotStorage(req, res, path, body, { files, credential, beforeRequest, read }) {
  if (!path.startsWith("/storage/v1/object/")) return false;
  const bucketPath = `/storage/v1/object/${snapshotBucket}`;
  const infoPath = `/storage/v1/object/info/${snapshotBucket}/`;
  const reply = (status, data) => res.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(data));
  const notFound = () => reply(404, { code: "NoSuchKey" });
  assert.equal(req.headers.apikey, credential);
  assert.equal(req.headers.authorization, undefined);

  if (req.method === "DELETE" && path === bucketPath) {
    const { prefixes } = JSON.parse(body);
    assert.equal(prefixes.length, 1);
    const [key] = prefixes;
    return reply(200, files.delete(key) ? [{ name: key }] : []);
  }

  const key = path.startsWith(infoPath) ? path.slice(infoPath.length) : path.slice(bucketPath.length + 1);
  if (!path.startsWith(infoPath) && !path.startsWith(bucketPath + "/")) {
    return reply(404, { code: "NoSuchBucket" });
  }
  if (beforeRequest?.(req.method, key) === false) {
    return reply(503, { code: "InternalError", message: "Fixture upstream rejected " + credential });
  }
  if (req.method === "POST" && !path.startsWith(infoPath)) {
    const upsert = key === "active-version.json";
    assert.equal(req.headers["x-upsert"], String(upsert));
    assert.equal(req.headers["content-type"], "application/json");
    if (!upsert && files.has(key)) return reply(409, { code: "ResourceAlreadyExists" });
    files.set(key, body);
    return reply(200, { Id: "fixture-object", Key: `${snapshotBucket}/${key}` });
  }
  if (req.method === "GET") {
    if (path.startsWith(infoPath)) return files.has(key) ? reply(200, { name: key }) : notFound();
    const payload = read ? read(key, files.get(key)) : files.get(key);
    if (payload === undefined) return notFound();
    return res.writeHead(200, { "content-type": "application/json" }).end(payload);
  }
  return reply(405, { code: "MethodNotAllowed" });
}
