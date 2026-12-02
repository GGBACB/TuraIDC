import { describe, expect, it } from "vitest";

import { fromPageResult, toPageParams } from "./pagination";

describe("pagination 适配层", () => {
  it("pageNum/pageSize → page/page_size", () => {
    expect(toPageParams({ pageNum: 3, pageSize: 50 })).toEqual({ page: 3, page_size: 50 });
  });

  it("list 不是数组时回落空数组（后端偶尔给 null）", () => {
    expect(fromPageResult(null).list).toEqual([]);
    expect(fromPageResult({ list: null } as never).list).toEqual([]);
  });

  it("total 是字符串时转成数字", () => {
    expect(fromPageResult({ total: "42" } as never).total).toBe(42);
  });

  it("缺字段时给安全默认值", () => {
    const page = fromPageResult({});
    expect(page).toEqual({ list: [], total: 0, page: 1, pageSize: 20 });
  });
});
