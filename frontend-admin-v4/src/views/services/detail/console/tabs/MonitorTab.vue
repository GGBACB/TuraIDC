<template>
  <section class="console-tab">
    <el-card shadow="never">
      <template #header>
        <div class="tab-head">
          <span class="tab-head__title">监控信息</span>
          <div class="tab-head__actions">
            <el-radio-group v-model="monitorState.range" @change="reload">
              <el-radio-button value="3h">3 小时</el-radio-button>
              <el-radio-button value="24h">24 小时</el-radio-button>
              <el-radio-button value="7d">7 天</el-radio-button>
              <el-radio-button value="30d">30 天</el-radio-button>
            </el-radio-group>
            <el-button :loading="monitorState.loading" @click="reload">刷新</el-button>
          </div>
        </div>
      </template>

      <el-alert v-if="monitorState.error" type="warning" :closable="false" show-icon :title="monitorState.error" />
      <el-empty
        v-if="monitorState.supported === false"
        :description="monitorState.message || '当前实例暂不支持监控'"
        :image-size="80"
      />
      <div v-else v-loading="monitorState.loading" class="monitor-grid">
        <article v-for="chart in monitorChartViews" :key="chart.key" class="monitor-card">
          <header class="monitor-card__head">
            <div class="monitor-card__title">
              <span>{{ chart.label }}</span>
              <strong>{{ chart.latestText }}</strong>
            </div>
            <small v-if="chart.latestTime">{{ chart.latestTime }}</small>
          </header>

          <div v-if="chart.series.length" class="monitor-chart">
            <div class="monitor-y-axis">
              <span v-for="tick in chart.yAxisTicks" :key="tick.key" :style="{ top: `${tick.top}%` }">
                {{ tick.label }}
              </span>
            </div>
            <div class="monitor-chart__main">
              <div class="monitor-chart__plot">
                <svg
                  class="monitor-svg"
                  :viewBox="`0 0 ${MONITOR_CHART_WIDTH} ${MONITOR_CHART_HEIGHT}`"
                  role="img"
                  :aria-label="`${chart.label}趋势图`"
                  preserveAspectRatio="none"
                  @mousemove="handleMonitorPointerMove($event, chart)"
                  @mouseleave="clearMonitorPointer"
                >
                  <g class="monitor-grid-lines">
                    <line
                      v-for="tick in chart.yAxisTicks"
                      :key="`${tick.key}-line`"
                      x1="0"
                      :y1="tick.y"
                      :x2="MONITOR_CHART_WIDTH"
                      :y2="tick.y"
                    />
                  </g>
                  <line
                    x1="0"
                    :y1="MONITOR_CHART_BOTTOM"
                    :x2="MONITOR_CHART_WIDTH"
                    :y2="MONITOR_CHART_BOTTOM"
                    class="monitor-axis"
                  />
                  <line x1="0" :y1="MONITOR_CHART_TOP" x2="0" :y2="MONITOR_CHART_BOTTOM" class="monitor-axis" />
                  <path
                    v-for="series in chart.series"
                    :key="series.key"
                    class="monitor-line"
                    :d="series.path"
                    :stroke="series.color"
                    :stroke-width="series.lineWidth"
                  />
                  <g v-if="resolveActiveMonitorPoint(chart)" class="monitor-pointer">
                    <line
                      :x1="resolveActiveMonitorPoint(chart)?.x"
                      :y1="MONITOR_CHART_TOP"
                      :x2="resolveActiveMonitorPoint(chart)?.x"
                      :y2="MONITOR_CHART_BOTTOM"
                    />
                    <template
                      v-for="seriesPoint in resolveActiveMonitorPoint(chart)?.seriesPoints || []"
                      :key="`${seriesPoint.key}-point`"
                    >
                      <circle
                        class="monitor-point-halo"
                        :cx="seriesPoint.x"
                        :cy="seriesPoint.y"
                        r="4.8"
                        :stroke="seriesPoint.color"
                        stroke-width="1.5"
                      />
                      <circle :cx="seriesPoint.x" :cy="seriesPoint.y" r="2.2" :fill="seriesPoint.color" />
                    </template>
                  </g>
                </svg>
                <div
                  v-if="resolveActiveMonitorPoint(chart)"
                  class="monitor-tooltip"
                  :style="resolveMonitorTooltipStyle(chart)"
                >
                  <strong>{{ resolveActiveMonitorPoint(chart)?.time }}</strong>
                  <span
                    v-for="seriesPoint in resolveActiveMonitorPoint(chart)?.seriesPoints || []"
                    :key="seriesPoint.key"
                    class="monitor-tooltip__row"
                  >
                    <i :style="{ backgroundColor: seriesPoint.color }" />
                    <b>{{ seriesPoint.name || chart.label }}</b>
                    <em>{{ seriesPoint.valueText }}</em>
                  </span>
                </div>
              </div>
              <div class="monitor-x-axis">
                <span>{{ chart.xAxisLabels.start }}</span>
                <span>{{ chart.xAxisLabels.middle }}</span>
                <span>{{ chart.xAxisLabels.end }}</span>
              </div>
            </div>
          </div>
          <div v-else class="monitor-empty">{{ chart.message || '当前时间范围内暂无趋势数据' }}</div>

          <div class="monitor-metrics">
            <span>平均 <strong>{{ chart.averageText }}</strong></span>
            <span>峰值 <strong>{{ chart.peakText }}</strong></span>
            <span>最低 <strong>{{ chart.lowestText }}</strong></span>
          </div>
        </article>
        <el-empty
          v-if="!monitorState.loading && !monitorState.charts.length"
          description="当前时间范围内暂无监控数据"
          :image-size="80"
        />
      </div>
    </el-card>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted } from "vue";
import { useConsoleTabs } from "../composables/useConsoleTabs";
import {
  MONITOR_CHART_BOTTOM,
  MONITOR_CHART_HEIGHT,
  MONITOR_CHART_TOP,
  MONITOR_CHART_WIDTH,
  useConsoleMonitor,
} from "../composables/useConsoleMonitor";
import type { ConsoleServiceDetail, ServiceConsoleCapabilities } from "../types";

const props = defineProps<{
  userId: number | string;
  serviceId: number | string;
  service: ConsoleServiceDetail;
  capabilities?: ServiceConsoleCapabilities | null;
}>();

const emit = defineEmits<{ (e: "refresh"): void }>();

const serviceId = computed(() => Number(props.serviceId || 0));

const { monitorState, loadMonitor } = useConsoleTabs({
  userId: props.userId,
  serviceId,
  onSuccess: () => emit("refresh"),
});

const {
  monitorChartViews,
  handleMonitorPointerMove,
  clearMonitorPointer,
  resolveActiveMonitorPoint,
  resolveMonitorTooltipStyle,
} = useConsoleMonitor(monitorState);

function reload() {
  void loadMonitor(true);
}

onMounted(() => {
  void loadMonitor();
});
</script>

<style lang="scss" scoped>
.console-tab {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.tab-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.tab-head__title {
  font-size: 14px;
  font-weight: 600;
}

.tab-head__actions {
  display: flex;
  gap: 8px;
  align-items: center;
}

.monitor-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
  gap: 16px;
}

.monitor-card {
  padding: 12px 14px 10px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 6px;
}

.monitor-card__head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  margin-bottom: 8px;

  small {
    color: var(--el-text-color-secondary);
  }
}

.monitor-card__title {
  display: flex;
  gap: 8px;
  align-items: baseline;

  span {
    font-size: 12px;
    color: var(--el-text-color-secondary);
  }

  strong {
    font-size: 16px;
  }
}

.monitor-chart {
  display: flex;
  gap: 6px;
}

.monitor-y-axis {
  position: relative;
  width: 58px;
  height: 140px;

  span {
    position: absolute;
    right: 0;
    font-size: 11px;
    color: var(--el-text-color-placeholder);
    white-space: nowrap;
    transform: translateY(-50%);
  }
}

.monitor-chart__main {
  flex: 1;
  min-width: 0;
}

.monitor-chart__plot {
  position: relative;
}

.monitor-svg {
  display: block;
  width: 100%;
  height: 140px;
  overflow: visible;
}

.monitor-grid-lines line {
  stroke: var(--el-border-color-lighter);
  stroke-dasharray: 3 3;
}

.monitor-axis {
  stroke: var(--el-border-color);
}

.monitor-line {
  fill: none;
  stroke-linecap: round;
}

.monitor-pointer line {
  stroke: var(--el-border-color-darker);
  stroke-dasharray: 3 3;
}

.monitor-point-halo {
  fill: none;
}

.monitor-tooltip {
  position: absolute;
  z-index: 2;
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 6px 8px;
  font-size: 11px;
  color: #fff;
  pointer-events: none;
  background: rgb(0 0 0 / 78%);
  border-radius: 4px;
  transform: translate(-50%, -110%);

  strong {
    font-size: 11px;
    opacity: 0.85;
  }
}

.monitor-tooltip__row {
  display: flex;
  gap: 6px;
  align-items: center;

  i {
    width: 6px;
    height: 6px;
    border-radius: 50%;
  }

  em {
    font-style: normal;
    font-weight: 600;
  }
}

.monitor-x-axis {
  display: flex;
  justify-content: space-between;
  margin-top: 4px;
  font-size: 11px;
  color: var(--el-text-color-placeholder);
}

.monitor-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 140px;
  font-size: 12px;
  color: var(--el-text-color-placeholder);
}

.monitor-metrics {
  display: flex;
  gap: 18px;
  margin-top: 8px;
  font-size: 12px;
  color: var(--el-text-color-secondary);

  strong {
    color: var(--el-text-color-primary);
  }
}
</style>
