<script setup lang="ts">
import BModal from './base/BModal.vue'
import BButton from './base/BButton.vue'

withDefaults(
  defineProps<{
    title: string
    message: string
    confirmText?: string
    danger?: boolean
  }>(),
  { confirmText: '确定', danger: true }
)

const emit = defineEmits<{ (e: 'confirm'): void; (e: 'close'): void }>()
</script>

<template>
  <BModal :title="title" :width="380" @close="emit('close')">
    <p class="msg">{{ message }}</p>
    <template #footer>
      <BButton variant="ghost" @click="emit('close')">取消</BButton>
      <BButton :variant="danger ? 'danger' : 'primary'" @click="emit('confirm')">
        {{ confirmText }}
      </BButton>
    </template>
  </BModal>
</template>

<style scoped>
.msg {
  font-size: var(--fs-sm);
  line-height: 1.6;
  color: var(--text-2);
  white-space: pre-line;
}
</style>
