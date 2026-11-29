import type { HttpContext } from '@adonisjs/core/http'
import app from '@adonisjs/core/services/app'
import logger from '@adonisjs/core/services/logger'
import { randomUUID } from 'node:crypto'
import { join } from 'node:path'
import { mkdir } from 'node:fs/promises'
import { DateTime } from 'luxon'
import Veterinarian from '#models/veterinarian'
import VetAttachment from '#models/vet_attachment'
import MedicalRecord from '#models/medical_record'
import { scopedPets } from '#services/vet_patient_scope'
import VetDocumentAnalysisService, {
  type VetDocumentAnalysis,
} from '#services/vet_document_analysis_service'

const VALID_CATEGORIES = ['lab_result', 'xray', 'report', 'other'] as const

function parseAnalysis(raw: string | null): VetDocumentAnalysis | null {
  if (!raw) return null
  try {
    return JSON.parse(raw)
  } catch {
    return null
  }
}

function serializeAttachment(a: VetAttachment) {
  return {
    id: a.id,
    petId: a.petId,
    petName: a.petName,
    category: a.category,
    fileName: a.fileName,
    fileType: a.fileType,
    fileSize: a.fileSize,
    description: a.description,
    analysisStatus: a.analysisStatus ?? null,
    analysisResult: parseAnalysis(a.analysisResult),
    analyzedAt: a.analyzedAt ? a.analyzedAt.toISO() : null,
    createdAt: a.createdAt.toISO(),
  }
}

export default class VetAttachmentsController {
  async index({ response, auth, request }: HttpContext) {
    const vet = auth.user as Veterinarian
    const { petName, petId, category } = request.qs()

    let query = VetAttachment.query()
      .where('veterinarian_id', vet.id)
      .orderBy('created_at', 'desc')

    if (petName) query = query.where('pet_name', petName)
    if (petId) query = query.where('pet_id', petId)
    if (category) query = query.where('category', category)

    const attachments = await query

    return response.ok({
      success: true,
      data: attachments.map(serializeAttachment),
    })
  }

  async store({ request, response, auth }: HttpContext) {
    const vet = auth.user as Veterinarian

    const file = request.file('file', {
      size: '10mb',
      extnames: ['jpg', 'jpeg', 'png', 'gif', 'pdf', 'doc', 'docx', 'webp'],
    })

    if (!file) {
      return response.badRequest({ success: false, message: 'Fichier requis' })
    }

    if (!file.isValid) {
      return response.badRequest({
        success: false,
        message: file.errors.map((e) => e.message).join(', '),
      })
    }

    const uploadDir = join(app.makePath('uploads'), 'attachments', String(vet.id))
    await mkdir(uploadDir, { recursive: true })

    const fileName = `${randomUUID()}.${file.extname}`
    await file.move(uploadDir, { name: fileName })

    const { petId, petName, category, description } = request.only([
      'petId',
      'petName',
      'category',
      'description',
    ])

    let scopedPetId: number | null = null
    let resolvedPetName = petName || null
    if (petId) {
      const pet = await scopedPets(vet.id).where('id', Number(petId)).first()
      if (pet) {
        scopedPetId = pet.id
        resolvedPetName = resolvedPetName || pet.name
      }
    }

    const cleanCategory = VALID_CATEGORIES.includes(category) ? category : 'other'

    const attachment = await VetAttachment.create({
      veterinarianId: vet.id,
      petId: scopedPetId,
      petName: resolvedPetName,
      category: cleanCategory,
      fileName: file.clientName,
      filePath: join('attachments', String(vet.id), fileName),
      fileType: (file.extname || '').toLowerCase(),
      fileSize: file.size,
      description: description || null,
    })

    return response.created({
      success: true,
      data: serializeAttachment(attachment),
    })
  }

  /**
   * POST /vet/attachments/:id/analyze
   * Analyse IA d'un document clinique (bilan PDF/photo, cliché radio, etc.).
   */
  async analyze({ params, response, auth }: HttpContext) {
    const vet = auth.user as Veterinarian
    const attachment = await VetAttachment.query()
      .where('id', params.id)
      .where('veterinarian_id', vet.id)
      .first()

    if (!attachment) {
      return response.notFound({ success: false, message: 'Fichier non trouvé' })
    }

    const pet = attachment.petId
      ? await scopedPets(vet.id).where('id', attachment.petId).first()
      : null

    attachment.analysisStatus = 'pending'
    await attachment.save()

    try {
      const service = new VetDocumentAnalysisService()
      const filePath = app.makePath('uploads', attachment.filePath)
      const analysis = await service.analyze({
        filePath,
        fileName: attachment.fileName,
        fileType: attachment.fileType,
        category: attachment.category,
        pet,
      })

      attachment.analysisStatus = 'completed'
      attachment.analysisResult = JSON.stringify(analysis)
      attachment.analyzedAt = DateTime.now()
      await attachment.save()

      return response.ok({
        success: true,
        data: serializeAttachment(attachment),
      })
    } catch (error: any) {
      logger.error(
        { err: error, attachmentId: attachment.id, vetId: vet.id },
        'Échec de l’analyse IA du document vétérinaire'
      )
      attachment.analysisStatus = 'failed'
      await attachment.save()

      return response.unprocessableEntity({
        success: false,
        message:
          error?.message ||
          "L'analyse IA du document a échoué. Vérifiez le format du fichier et réessayez.",
      })
    }
  }

  /**
   * POST /vet/attachments/:id/save-to-record
   * Verse la synthèse validée d'un document analysé dans le dossier médical du patient.
   */
  async saveToRecord({ params, response, auth }: HttpContext) {
    const vet = auth.user as Veterinarian
    const attachment = await VetAttachment.query()
      .where('id', params.id)
      .where('veterinarian_id', vet.id)
      .first()

    if (!attachment) {
      return response.notFound({ success: false, message: 'Fichier non trouvé' })
    }

    if (!attachment.petId) {
      return response.badRequest({
        success: false,
        message: "Ce document n'est rattaché à aucun dossier patient.",
      })
    }

    const pet = await scopedPets(vet.id).where('id', attachment.petId).first()
    if (!pet) {
      return response.notFound({
        success: false,
        message: 'Patient non trouvé ou accès révoqué',
      })
    }

    const analysis = parseAnalysis(attachment.analysisResult)
    if (!analysis) {
      return response.badRequest({
        success: false,
        message: "Lancez d'abord l'analyse IA du document avant de l'ajouter au dossier.",
      })
    }

    const service = new VetDocumentAnalysisService()
    const description = service.formatForMedicalRecord(analysis, attachment.fileName)
    const parsedDate = analysis.examDate ? DateTime.fromISO(analysis.examDate) : null
    const recordDate = parsedDate?.isValid ? parsedDate : DateTime.now()
    const vetDisplayName = [vet.firstName, vet.lastName].filter(Boolean).join(' ')
    const vetName = vetDisplayName ? `Dr. ${vetDisplayName}` : vet.clinicName || null

    const record = await MedicalRecord.create({
      petId: pet.id,
      type: 'visit',
      title: analysis.title || `Analyse — ${attachment.fileName}`,
      description,
      date: recordDate,
      vetName,
    })

    return response.created({
      success: true,
      data: { id: record.id, title: record.title },
      message: 'Synthèse ajoutée au dossier médical',
    })
  }

  async download({ params, response, auth }: HttpContext) {
    const vet = auth.user as Veterinarian
    const attachment = await VetAttachment.query()
      .where('id', params.id)
      .where('veterinarian_id', vet.id)
      .first()

    if (!attachment) {
      return response.notFound({ success: false, message: 'Fichier non trouvé' })
    }

    const filePath = app.makePath('uploads', attachment.filePath)
    return response.download(filePath, true)
  }

  async destroy({ params, response, auth }: HttpContext) {
    const vet = auth.user as Veterinarian
    const attachment = await VetAttachment.query()
      .where('id', params.id)
      .where('veterinarian_id', vet.id)
      .first()

    if (!attachment) {
      return response.notFound({ success: false, message: 'Fichier non trouvé' })
    }

    await attachment.delete()
    return response.ok({ success: true, message: 'Fichier supprimé' })
  }
}
