import { describe, expect, it } from "vitest";

import { useAsyncData, useListPage } from "./useListPage";

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => {
    resolve = r;
  });
  return { promise, resolve };
}

describe("useListPage 竞态保护（B1 的地基）", () => {
  it("慢响应后到时被丢弃，列表保留最后一次结果", async () => {
    const first = deferred<{ list: { id: number }[]; total: number }>();
    const second = deferred<{ list: { id: number }[]; total: number }>();
    const queue = [first.promise, second.promise];
    const page = useListPage(() => queue.shift() as never);

    const p1 = page.load();
    const p2 = page.load();

    second.resolve({ list: [{ id: 2 }], total: 1 });
    await p2;
    first.resolve({ list: [{ id: 1 }], total: 1 });
    await p1;

    expect(page.rows.value).toEqual([{ id: 2 }]);
    expect(page.loading.value).toBe(false);
  });

  it("search() 把页码重置回 1", async () => {
    const page = useListPage(async () => ({ list: [], total: 0 }));
    page.pagination.pageNum = 5;
    await page.search();
    expect(page.pagination.pageNum).toBe(1);
  });
});

describe("useAsyncData（B4 失败不抛）", () => {
  it("失败时置 failed、保留旧数据、不向外抛", async () => {
    let attempt = 0;
    const { data, failed, loaded, load } = useAsyncData(async () => {
      attempt += 1;
      if (attempt === 1) return ["ok"];
      throw new Error("500");
    });

    await load();
    expect(data.value).toEqual(["ok"]);
    expect(loaded.value).toBe(true);

    await expect(load()).resolves.toBeUndefined();
    expect(failed.value).toBe(true);
    expect(data.value).toEqual(["ok"]);
  });
});
