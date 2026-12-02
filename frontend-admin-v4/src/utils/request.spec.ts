import AxiosMockAdapter from "axios-mock-adapter";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError, http, request } from "./request";
import { AuthStorage } from "./auth";

let mock: AxiosMockAdapter;

describe("请求层：成功/失败与重试边界", () => {
  beforeEach(() => {
    mock = new AxiosMockAdapter(http);
    AuthStorage.setToken("test-token");
  });

  afterEach(() => {
    mock.restore();
    AuthStorage.clearToken();
    vi.clearAllMocks();
  });

  it("code:0 时解包 data", async () => {
    mock.onGet("/ok").reply(200, { code: 0, message: "ok", data: { id: 7 } });
    await expect(request.get({ url: "/ok" })).resolves.toEqual({ id: 7 });
  });

  it("业务码非 0 抛 ApiError 且带 message", async () => {
    mock.onGet("/bad").reply(200, { code: 42200, message: "参数不对", data: null });
    await expect(request.get({ url: "/bad" })).rejects.toBeInstanceOf(ApiError);
    await expect(request.get({ url: "/bad" })).rejects.toMatchObject({ code: 42200 });
  });

  it("POST 5xx 不重试（只有安全方法才重试）", async () => {
    mock.onPost("/submit").reply(500, { code: 50000, message: "炸了" });
    await expect(request.post({ url: "/submit" })).rejects.toBeTruthy();
    expect(mock.history.post.length).toBe(1);
  });

  it("GET 4xx 不重试（重试无意义且会加剧限流）", async () => {
    mock.onGet("/missing").reply(404, { code: 40400, message: "没有" });
    await expect(request.get({ url: "/missing" })).rejects.toBeTruthy();
    expect(mock.history.get.length).toBe(1);
  });

  it("401 清掉本地令牌（跳转由 handler 负责）", async () => {
    mock.onGet("/secure").reply(401, { code: 40100, message: "登录已过期" });
    await expect(request.get({ url: "/secure" })).rejects.toBeTruthy();
    expect(AuthStorage.getToken()).toBe("");
  });
});
