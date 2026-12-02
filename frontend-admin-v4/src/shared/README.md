# src/shared

从 `TuraIDC/shared` 同步过来的、与 UI 框架无关的共享模块。**不要在这里改逻辑**，改源头再同步，否则 v3 与 v4 会分叉。

| 文件 | 来源 | 同步时机 |
| --- | --- | --- |
| `statusConfig.js` / `statusConfig.d.ts` | `TuraIDC/shared/statusConfig.js` | 状态映射（订单/账单/支付/工单…）变更时 |

P1 需要时再补：`billingCycle.js`、`extraStatusMaps.js`、`locale/*`。
