import { createHash } from 'crypto'
import { existsSync, readFileSync, writeFileSync, copyFileSync, mkdirSync } from 'fs'
import { join, dirname } from 'path'
import { store } from './store'
import { vaultPath, syncStatePath, SYNC_FILE } from './paths'
import type { SyncResult, SyncStatus } from '../shared/types'

interface SyncState {
  lastSyncedHash: string
  lastLocalHash: string
  lastSyncAt: number
}

function sha256(file: string): string {
  return createHash('sha256').update(readFileSync(file)).digest('hex')
}

function readState(): SyncState | null {
  try {
    if (!existsSync(syncStatePath())) return null
    return JSON.parse(readFileSync(syncStatePath(), 'utf8')) as SyncState
  } catch {
    return null
  }
}

function writeState(state: SyncState): void {
  writeFileSync(syncStatePath(), JSON.stringify(state), 'utf8')
}

function backupFile(src: string, tag: string): void {
  const dir = join(dirname(src), '同步备份')
  mkdirSync(dir, { recursive: true })
  const stamp = new Date().toISOString().replace(/[:.]/g, '-')
  copyFileSync(src, join(dir, `${tag}-${stamp}.mbb`))
}

export function getSyncStatus(): SyncStatus {
  const s = store.getSettings()
  if (!s.syncEnabled || !s.syncDir) {
    return { enabled: false, dir: s.syncDir, state: 'disabled', message: '未启用云同步', lastSyncAt: null }
  }
  const st = readState()
  return {
    enabled: true,
    dir: s.syncDir,
    state: st ? 'synced' : 'idle',
    message: st ? '已同步' : '尚未同步',
    lastSyncAt: st?.lastSyncAt ?? null
  }
}

export function syncNow(): SyncResult {
  const s = store.getSettings()
  if (!s.syncEnabled || !s.syncDir) {
    return { ok: false, action: 'disabled', message: '未启用云同步' }
  }
  if (!store.isUnlocked()) {
    return { ok: false, action: 'error', message: '金库未解锁' }
  }

  try {
    mkdirSync(s.syncDir, { recursive: true })
  } catch {
    return { ok: false, action: 'error', message: '无法访问同步目录，请检查路径' }
  }

  const localPath = vaultPath()
  const remotePath = join(s.syncDir, SYNC_FILE)
  const localHash = sha256(localPath)
  const prev = readState()

  // 远端不存在：直接推送
  if (!existsSync(remotePath)) {
    copyFileSync(localPath, remotePath)
    writeState({ lastSyncedHash: localHash, lastLocalHash: localHash, lastSyncAt: Date.now() })
    return { ok: true, action: 'pushed', message: '已上传到云同步目录' }
  }

  const remoteHash = sha256(remotePath)

  // 内容一致
  if (localHash === remoteHash) {
    writeState({ lastSyncedHash: localHash, lastLocalHash: localHash, lastSyncAt: Date.now() })
    return { ok: true, action: 'up-to-date', message: '已是最新，无需同步' }
  }

  const lastSynced = prev?.lastSyncedHash ?? null
  const localUnchanged = lastSynced !== null && lastSynced === localHash
  const remoteUnchanged = lastSynced !== null && lastSynced === remoteHash

  // 本地没变、远端变了 → 拉取远端
  if (localUnchanged && !remoteUnchanged) {
    copyFileSync(remotePath, localPath)
    store.reloadFromDisk()
    writeState({ lastSyncedHash: remoteHash, lastLocalHash: remoteHash, lastSyncAt: Date.now() })
    return { ok: true, action: 'pulled', message: '已从云同步目录拉取最新数据' }
  }

  // 远端没变、本地变了 → 推送本地
  if (remoteUnchanged && !localUnchanged) {
    copyFileSync(localPath, remotePath)
    writeState({ lastSyncedHash: localHash, lastLocalHash: localHash, lastSyncAt: Date.now() })
    return { ok: true, action: 'pushed', message: '已把最新修改上传到云同步目录' }
  }

  // 两边都变了 → 冲突：备份远端，本地优先
  backupFile(remotePath, '云端冲突备份')
  copyFileSync(localPath, remotePath)
  writeState({ lastSyncedHash: localHash, lastLocalHash: localHash, lastSyncAt: Date.now() })
  return {
    ok: true,
    action: 'conflict',
    message: '检测到两边都有修改，已备份云端版本并以本地为准'
  }
}
