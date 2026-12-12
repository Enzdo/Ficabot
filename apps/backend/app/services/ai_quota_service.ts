import { DateTime } from 'luxon'
import ChatMessage from '#models/chat_message'
import TrainingAssessment from '#models/training_assessment'

export interface QuotaCheckResult {
  allowed: boolean
  limit: number
  used: number
  window: 'day' | 'month'
  message?: string
}

export const AI_QUOTAS = {
  chatPerDay: 30,
  photoAnalysisPerDay: 5,
  photoAnalysisPerMonth: 30,
  healthBookScanPerDay: 10,
  healthBookScanPerMonth: 30,
  trainingPlanPerMonth: 3,
} as const

type MemoryBucketKey = 'photo_analysis' | 'health_book_scan'

const memoryEvents = new Map<string, number[]>()

function pruneOldEvents(timestamps: number[], cutoffMs: number): number[] {
  return timestamps.filter((ts) => ts >= cutoffMs)
}

function checkAndRecordMemoryQuota(
  userId: number,
  bucket: MemoryBucketKey,
  dailyLimit: number,
  monthlyLimit: number,
  label: string
): QuotaCheckResult {
  const key = `${bucket}:${userId}`
  const now = DateTime.now()
  const dayStartMs = now.startOf('day').toMillis()
  const monthStartMs = now.startOf('month').toMillis()

  const existing = pruneOldEvents(memoryEvents.get(key) ?? [], monthStartMs)
  const usedMonth = existing.length
  const usedDay = existing.filter((ts) => ts >= dayStartMs).length

  if (usedDay >= dailyLimit) {
    memoryEvents.set(key, existing)
    return {
      allowed: false,
      limit: dailyLimit,
      used: usedDay,
      window: 'day',
      message: `Limite quotidienne atteinte (${dailyLimit} ${label} par jour). Réessayez demain.`,
    }
  }

  if (usedMonth >= monthlyLimit) {
    memoryEvents.set(key, existing)
    return {
      allowed: false,
      limit: monthlyLimit,
      used: usedMonth,
      window: 'month',
      message: `Limite mensuelle atteinte (${monthlyLimit} ${label} par mois).`,
    }
  }

  existing.push(now.toMillis())
  memoryEvents.set(key, existing)

  return {
    allowed: true,
    limit: dailyLimit,
    used: usedDay + 1,
    window: 'day',
  }
}

export default class AiQuotaService {
  static async checkChatQuota(userId: number): Promise<QuotaCheckResult> {
    const startOfDay = DateTime.now().startOf('day').toSQL()
    const rows = await ChatMessage.query()
      .where('userId', userId)
      .where('role', 'user')
      .where('createdAt', '>=', startOfDay!)
      .count('* as total')

    const used = Number(rows[0]?.$extras?.total ?? 0)
    if (used >= AI_QUOTAS.chatPerDay) {
      return {
        allowed: false,
        limit: AI_QUOTAS.chatPerDay,
        used,
        window: 'day',
        message: `Limite quotidienne atteinte (${AI_QUOTAS.chatPerDay} messages par jour). Réessayez demain.`,
      }
    }

    return {
      allowed: true,
      limit: AI_QUOTAS.chatPerDay,
      used,
      window: 'day',
    }
  }

  static async checkTrainingPlanQuota(userId: number): Promise<QuotaCheckResult> {
    const startOfMonth = DateTime.now().startOf('month').toSQL()
    const rows = await TrainingAssessment.query()
      .where('userId', userId)
      .whereNotNull('planGeneratedAt')
      .where('planGeneratedAt', '>=', startOfMonth!)
      .count('* as total')

    const used = Number(rows[0]?.$extras?.total ?? 0)
    if (used >= AI_QUOTAS.trainingPlanPerMonth) {
      return {
        allowed: false,
        limit: AI_QUOTAS.trainingPlanPerMonth,
        used,
        window: 'month',
        message: `Limite mensuelle atteinte (${AI_QUOTAS.trainingPlanPerMonth} plans d'éducation par mois).`,
      }
    }

    return {
      allowed: true,
      limit: AI_QUOTAS.trainingPlanPerMonth,
      used,
      window: 'month',
    }
  }

  static consumePhotoAnalysisQuota(userId: number): QuotaCheckResult {
    return checkAndRecordMemoryQuota(
      userId,
      'photo_analysis',
      AI_QUOTAS.photoAnalysisPerDay,
      AI_QUOTAS.photoAnalysisPerMonth,
      'analyses photo'
    )
  }

  static consumeHealthBookScanQuota(userId: number): QuotaCheckResult {
    return checkAndRecordMemoryQuota(
      userId,
      'health_book_scan',
      AI_QUOTAS.healthBookScanPerDay,
      AI_QUOTAS.healthBookScanPerMonth,
      'scans de carnet'
    )
  }
}
