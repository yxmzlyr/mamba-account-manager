import { app } from 'electron'
import { join } from 'path'

export const VAULT_FILE = 'vault.mbb'
export const SYNC_FILE = 'mamba-vault.mbb'
export const SYNC_STATE_FILE = 'sync-state.json'
export const LOG_FILE = 'dev.log'

export function userDataDir(): string {
  return app.getPath('userData')
}

export function vaultPath(): string {
  return join(userDataDir(), VAULT_FILE)
}

export function syncStatePath(): string {
  return join(userDataDir(), SYNC_STATE_FILE)
}

export function logPath(): string {
  return join(userDataDir(), LOG_FILE)
}

export function defaultBackupDir(): string {
  return join(app.getPath('documents'), '账号管理器备份')
}

export function defaultExportDir(): string {
  return app.getPath('documents')
}
