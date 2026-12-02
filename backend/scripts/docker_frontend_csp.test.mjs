import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const repositoryRoot = path.resolve(scriptDirectory, "..", "..");
const nginxConf = fs.readFileSync(
  path.join(repositoryRoot, "deploy/docker/frontends/nginx-default.conf"),
  "utf8",
);
const dockerfile = fs.readFileSync(
  path.join(repositoryRoot, "deploy/docker/frontends/Dockerfile"),
  "utf8",
);

const apps = [
  { name: "www", port: 8081, snippet: "frontend-csp-www.conf" },
  { name: "console", port: 8082, snippet: "frontend-csp-console.conf" },
  { name: "admin", port: 8083, snippet: "frontend-csp-admin.conf" },
];

function findBlock(source, start, open) {
  const openAt = source.indexOf(open, start);
  assert.notEqual(openAt, -1, `missing ${open}`);
  let depth = 0;
  for (let index = openAt; index < source.length; index += 1) {
    if (source[index] === "{") depth += 1;
    if (source[index] === "}") {
      depth -= 1;
      if (depth === 0) return source.slice(openAt, index + 1);
    }
  }
  assert.fail(`unterminated block ${open}`);
}

for (const app of apps) {
  test(`${app.name} server and Cache-Control locations apply its CSP headers`, () => {
    const listenAt = nginxConf.indexOf(`listen ${app.port};`);
    assert.notEqual(listenAt, -1, `missing Nginx server for ${app.port}`);
    const serverStart = nginxConf.lastIndexOf("server {", listenAt);
    const server = findBlock(nginxConf, serverStart, "{");
    const includeLine = `include /etc/nginx/snippets/${app.snippet};`;
    assert.ok(server.includes(includeLine), `server ${app.port} missing ${includeLine}`);
    if (app.name === "www") {
      for (const pattern of ["location = / {", "location ~ ^/(robots\\.txt|sitemap\\.xml)", "location ~ ^/[^./]+/?$"]) {
        const locationAt = server.indexOf(pattern);
        assert.notEqual(locationAt, -1, `www missing proxy location ${pattern}`);
        const block = findBlock(server, locationAt, "{");
        assert.ok(block.includes(includeLine), `www proxy ${pattern} missing CSP include`);
      }
    }

    for (const location of ["location /assets/", "location /"]) {
      const locationAt = server.indexOf(location);
      assert.notEqual(locationAt, -1, `server ${app.port} missing ${location}`);
      const block = findBlock(server, locationAt, "{");
      assert.ok(block.includes("add_header Cache-Control"), `${location} must retain cache policy`);
      assert.ok(block.includes(includeLine), `${location} must reapply security headers`);
    }

    const sourceSnippet = fs.readFileSync(
      path.join(repositoryRoot, "deploy/docker/frontends", app.snippet),
      "utf8",
    );
    for (const header of ["Content-Security-Policy", "X-Frame-Options", "X-Content-Type-Options"]) {
      assert.ok(sourceSnippet.includes(`add_header ${header}`), `${app.snippet} missing ${header}`);
    }
    assert.ok(
      dockerfile.includes(`COPY deploy/docker/frontends/${app.snippet} /etc/nginx/snippets/${app.snippet}`),
      `Dockerfile does not copy ${app.snippet}`,
    );
  });
}

test("runtime admin root is built from the standalone Admin V4 stage", () => {
  assert.match(
    dockerfile,
    /^FROM node:24-slim AS adminv4-builder$/m,
    "Dockerfile is missing the Admin V4 builder stage",
  );
  assert.match(
    dockerfile,
    /^COPY --from=adminv4-builder \/app\/frontend-admin-v4\/dist \/usr\/share\/nginx\/html\/admin$/m,
    "runtime does not copy the Admin V4 dist to /admin",
  );
  assert.doesNotMatch(
    dockerfile,
    /COPY --from=builder [^\n]*frontend-admin-v3\/dist/,
    "runtime must not serve the legacy Admin V3 dist",
  );
});

test("root workspace builder only builds www and console", () => {
  const workspaceStage = dockerfile.slice(
    dockerfile.indexOf("FROM node:22-slim AS builder"),
    dockerfile.indexOf("FROM node:24-slim AS adminv4-builder"),
  );
  assert.ok(workspaceStage.length > 0, "missing root builder stage");
  assert.match(workspaceStage, /run build:user-v3-www/);
  assert.match(workspaceStage, /run build:user-v4-console/);
  assert.doesNotMatch(
    workspaceStage,
    /run build:admin-v3/,
    "root builder still builds Admin V3; V4 must be the delivered admin",
  );
});

console.log("Docker frontend CSP wiring checks passed");
