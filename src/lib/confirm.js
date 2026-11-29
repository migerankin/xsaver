import { reactive } from 'vue'

/** 全局确认框状态，由 App 里挂载的 <ConfirmDialog /> 渲染 */
export const confirmState = reactive({
  visible: false,
  title: '确认操作',
  message: '',
  confirmText: '确定',
  cancelText: '取消',
  danger: true,
  resolve: null
})

/**
 * 弹出确认框，返回 Promise<boolean>。
 * await confirmDialog({ title, message, confirmText, danger })
 */
export function confirmDialog(options = {}) {
  return new Promise((resolve) => {
    if (confirmState.resolve) confirmState.resolve(false)
    confirmState.visible = true
    confirmState.title = options.title || '确认操作'
    confirmState.message = options.message || ''
    confirmState.confirmText = options.confirmText || '确定'
    confirmState.cancelText = options.cancelText || '取消'
    confirmState.danger = options.danger !== false
    confirmState.resolve = resolve
  })
}

export function resolveConfirm(value) {
  const resolve = confirmState.resolve
  confirmState.visible = false
  confirmState.resolve = null
  if (resolve) resolve(Boolean(value))
}
