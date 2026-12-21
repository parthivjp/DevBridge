import express from "express";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { errorHandler } from "./errorHandler";

describe("errorHandler", () => {
  it("explains when the snapshot upsert index is missing", async () => {
    const app = express();
    app.get("/", (_request, _response, next) => {
      next(Object.assign(new Error("missing conflict constraint"), { code: "42P10" }));
    });
    app.use(errorHandler);

    const response = await request(app).get("/");

    expect(response.status).toBe(503);
    expect(response.body.error.code).toBe("SNAPSHOT_SCHEMA_NOT_READY");
    expect(response.body.error.message).toContain("202612160002_latest_code_snapshot.sql");
  });

  it("keeps unexpected errors generic", async () => {
    const app = express();
    app.get("/", (_request, _response, next) => next(new Error("private database detail")));
    app.use(errorHandler);

    const response = await request(app).get("/");

    expect(response.status).toBe(500);
    expect(response.body.error.message).toBe("An unexpected error occurred");
    expect(JSON.stringify(response.body)).not.toContain("private database detail");
  });
});
