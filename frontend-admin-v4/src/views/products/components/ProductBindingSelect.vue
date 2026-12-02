<template>
  <el-tree-select
    v-model="localValue"
    class="product-binding-select"
    :data="treeOptions"
    :props="{ label: 'label', children: 'children' }"
    node-key="value"
    multiple
    filterable
    clearable
    check-strictly
    collapse-tags
    collapse-tags-tooltip
    :loading="treeLoading"
    :placeholder="placeholder"
    :disabled="disabled || treeLoading"
    :render-after-expand="false"
    @change="handleChange"
  >
    <template #default="{ data }">
      <span :class="{ 'is-group': data.node_type !== 'product' }">{{ data.label }}</span>
    </template>
  </el-tree-select>
</template>

<script setup lang="ts">
import { fetchCouponProductTree, type CouponTreeNode } from "@/api/coupons";
import type { ProductBindingRecord } from "@/api/products";

/**
 * 商品/商品组多选（优惠券使用范围、规格绑定、流量包绑定共用）
 *
 * 允许勾父级分组：勾分组表示「该分组下全部商品」，提交前展开成叶子商品 ID——
 * 后端只认 product_ids，分组 ID 传过去会被当成不存在的商品。
 */
const props = withDefaults(
  defineProps<{
    modelValue?: Array<number | string> | number | string | null;
    existingBindings?: ProductBindingRecord[];
    placeholder?: string;
    disabled?: boolean;
    /** 是否允许勾选分组节点（规格绑定、流量包绑定需要；优惠券也允许） */
    allowGroup?: boolean;
  }>(),
  {
    modelValue: () => [],
    existingBindings: () => [],
    placeholder: "按分类批量选择商品",
    disabled: false,
    allowGroup: true,
  },
);

const emit = defineEmits<{
  "update:modelValue": [value: number[]];
  change: [payload: { binding_ids: string[]; bindings: ProductBindingRecord[] }];
}>();

const treeLoading = ref(false);
const treeData = ref<CouponTreeNode[]>([]);

const treeOptions = computed<CouponTreeNode[]>(() => {
  if (props.allowGroup) return treeData.value;
  // 不允许勾分组时把分组节点置灰，避免选完才发现提交不了
  const decorate = (nodes: CouponTreeNode[]): CouponTreeNode[] =>
    nodes.map((node) => ({
      ...node,
      disabled: node.node_type !== "product",
      children: node.children ? decorate(node.children) : undefined,
    }));
  return decorate(treeData.value);
});

const normalizedValue = computed<string[]>(() => {
  const raw = Array.isArray(props.modelValue) ? props.modelValue : [props.modelValue];
  return raw
    .map((item) => Number(item || 0))
    .filter((item) => item > 0)
    .map((item) => `product:${item}`);
});

const localValue = ref<string[]>([]);

const nodeIndex = computed(() => {
  const map = new Map<string, CouponTreeNode>();
  const walk = (nodes: CouponTreeNode[]) => {
    nodes.forEach((node) => {
      map.set(node.value, node);
      if (node.children) walk(node.children);
    });
  };
  walk(treeData.value);
  return map;
});

const bindingIndex = computed(() => {
  const map = new Map<number, ProductBindingRecord>();
  nodeIndex.value.forEach((node) => {
    if (node.node_type === "product" && node.bindings) map.set(Number(node.product_id), node.bindings);
  });
  props.existingBindings.forEach((binding) => {
    const id = Number(binding.product_id || 0);
    if (id > 0 && !map.has(id)) map.set(id, binding);
  });
  return map;
});

watch(
  () => normalizedValue.value.join(","),
  () => {
    localValue.value = normalizedValue.value;
  },
  { immediate: true },
);

function collectProductIds(node: CouponTreeNode): number[] {
  if (node.node_type === "product") return [Number(node.product_id || 0)].filter((id) => id > 0);
  return (node.children || []).flatMap((child) => collectProductIds(child));
}

function handleChange(values: unknown) {
  const selected = Array.isArray(values) ? values.map((item) => String(item)) : [];
  const ids = Array.from(new Set(selected.flatMap((value) => {
    const node = nodeIndex.value.get(value);
    return node ? collectProductIds(node) : [];
  }))).filter((id) => id > 0);

  emit("update:modelValue", ids);
  emit("change", {
    binding_ids: ids.map((id) => String(id)),
    bindings: ids.map((id) => bindingIndex.value.get(id)).filter((item): item is ProductBindingRecord => !!item),
  });
}

async function loadTree() {
  treeLoading.value = true;
  try {
    treeData.value = await fetchCouponProductTree();
  } catch {
    treeData.value = [];
  } finally {
    treeLoading.value = false;
  }
}

onMounted(loadTree);
</script>

<style lang="scss" scoped>
.product-binding-select {
  width: 100%;
}

.is-group {
  font-weight: 600;
  color: var(--el-text-color-regular);
}
</style>
