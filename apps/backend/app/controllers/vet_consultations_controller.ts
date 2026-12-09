import type { HttpContext } from '@adonisjs/core/http'
import { DateTime } from 'luxon'
import { readFile } from 'node:fs/promises'
import { cuid } from '@adonisjs/core/helpers'
import app from '@adonisjs/core/services/app'
import logger from '@adonisjs/core/services/logger'
import mail from '@adonisjs/mail/services/main'
import MedicalRecord from '#models/medical_record'
import UserNotification from '#models/user_notification'
import UserVeterinarian from '#models/user_veterinarian'
import VetChatMessage from '#models/vet_chat_message'
import VetDictation, { type ConsultationMode } from '#models/vet_dictation'
import VetMessageNotification from '#mails/vet_message_notification'
import ConsultationService, { DICTATION_LANGUAGES } from '#services/consultation_service'
import Veterinarian from '#models/veterinarian'
import { listTemplatesFor } from '#services/report_template_resolver'
import DictationRunner from '#services/dictation_runner'
import { findScopedPetByToken } from '#services/vet_patient_scope'

/** Normalise un jeton reçu en multipart (où `null` arrive parfois en texte). */
const normalizeToken = (raw: unknown): string | null => {
  const s = typeof raw === 'string' ? raw.trim() : ''
  return s && s !== 'null' && s !== 'undefined' ? s : null
}

const normalizeMode = (raw: unknown): ConsultationMode =>
  raw === 'ambient' ? 'ambient' : 'dictation'

const isTruthyConsent = (raw: unknown): boolean =>
  raw === true || raw === 'true' || raw === '1' || raw === 1

/** Forme unique envoyée au navigateur, que la dictée soit consultée seule ou en liste. */
const serializeDictation = (dictation: VetDictation) => ({
  id: dictation.id,
  status: dictation.status,
  mode: dictation.mode || 'dictation',
  clientConsentAt: dictation.clientConsentAt?.toISO() ?? null,
  transcript: dictation.transcript,
  draft: dictation.draft,
  message: dictation.errorMessage,
  templateId: dictation.templateId,
  petToken: dictation.petToken,
  createdAt: dictation.createdAt?.toISO() ?? null,
})

/**
 * Dictée de consultation : l'audio est transcrit puis mis en forme en
 * compte rendu, que le vétérinaire relit avant de l'enregistrer.
 *
 * Rien n'est écrit en base à l'étape de transcription : le praticien garde
 * la main sur ce qui rejoint le dossier du patient.
 */
export default class VetConsultationsController {
  /**
   * GET /vet/consultations/options
   * Modèles de compte rendu et langues disponibles.
   */
  async options({ response, auth }: HttpContext) {
    // La liste vient de la bibliothèque : les modèles que le praticien compose
    // sur la page « Modèles » apparaissent ici, ce qui n'était pas le cas tant
    // que la constante faisait seule autorité.
    const templates = await listTemplatesFor((auth.user as Veterinarian | null)?.id)

    return response.ok({
      success: true,
      data: {
        templates,
        languages: DICTATION_LANGUAGES,
      },
    })
  }

  /**
   * POST /vet/consultations/transcribe
   * multipart : audio (fichier), token, template, language, instruction
   */
  async transcribe({ request, response, auth }: HttpContext) {
    // 18 Mo : sous la limite globale du bodyparser (20 Mo, config/bodyparser.ts),
    // pour que l'erreur renvoyée soit la nôtre et non celle du parseur.
    // À ~24 kbps mono, cela laisse largement plus d'une heure de dictée.
    const audio = request.file('audio', {
      size: '18mb',
      extnames: ['webm', 'ogg', 'mp3', 'mp4', 'm4a', 'wav'],
    })

    if (!audio) {
      return response.badRequest({
        success: false,
        message: 'Aucun enregistrement reçu',
      })
    }

    if (!audio.isValid) {
      return response.badRequest({
        success: false,
        message: audio.errors[0]?.message ?? 'Enregistrement invalide',
      })
    }

    const token = normalizeToken(request.input('token'))
    const templateId = request.input('template')
    const instruction = request.input('instruction')
    const language = request.input('language', 'fr')
    const mode = normalizeMode(request.input('mode'))
    const clientConsent = isTruthyConsent(request.input('clientConsent'))

    if (mode === 'ambient' && !clientConsent) {
      return response.badRequest({
        success: false,
        message: "Le consentement du propriétaire est requis pour l'enregistrement en consultation directe.",
      })
    }

    const vet = auth.user as Veterinarian | null
    const pet = token && vet ? await findScopedPetByToken(vet.id, token) : null

    try {
      const buffer = await readFile(audio.tmpPath!)
      const service = new ConsultationService()

      const transcript = await service.transcribe(
        buffer,
        `consultation.${audio.extname || 'webm'}`,
        language,
        mode
      )

      if (!transcript) {
        return response.unprocessableEntity({
          success: false,
          message:
            "L'enregistrement n'a produit aucun texte. Réessayez en parlant plus près du micro.",
        })
      }

      const draft = await service.structure(transcript, pet, {
        templateId,
        instruction,
        veterinarianId: (auth.user as Veterinarian | null)?.id,
        mode,
      })

      return response.ok({
        success: true,
        data: { transcript, draft },
      })
    } catch (error) {
      return response.internalServerError({
        success: false,
        message: "La transcription a échoué. L'enregistrement n'a pas été conservé.",
      })
    }
  }

  /**
   * POST /vet/consultations/dictations
   * multipart : audio (fichier), token, template, language, instruction
   *
   * Dépose la dictée et rend la main aussitôt. Le traitement se poursuit en
   * arrière-plan ; le navigateur suit son avancement par l'identifiant renvoyé.
   */
  async startDictation({ request, response, auth }: HttpContext) {
    const audio = request.file('audio', {
      size: '18mb',
      extnames: ['webm', 'ogg', 'mp3', 'mp4', 'm4a', 'wav'],
    })

    if (!audio) {
      return response.badRequest({ success: false, message: 'Aucun enregistrement reçu' })
    }

    if (!audio.isValid) {
      return response.badRequest({
        success: false,
        message: audio.errors[0]?.message ?? 'Enregistrement invalide',
      })
    }

    const vet = auth.user as any
    const mode = normalizeMode(request.input('mode'))
    const clientConsent = isTruthyConsent(request.input('clientConsent'))

    if (mode === 'ambient' && !clientConsent) {
      return response.badRequest({
        success: false,
        message: "Le consentement du propriétaire est requis pour l'enregistrement en consultation directe.",
      })
    }

    // Sorti du dossier temporaire du parseur, que la fin de requête nettoie :
    // le traitement lui survit, le fichier doit donc lui survivre aussi.
    const extname = audio.extname || 'webm'
    const filename = `${cuid()}.${extname}`
    await audio.move(app.tmpPath('dictations'), { name: filename })
    const audioPath = app.tmpPath('dictations', filename)

    const dictation = await VetDictation.create({
      veterinarianId: vet.id,
      status: 'pending',
      language: request.input('language', 'fr'),
      mode,
      clientConsentAt: mode === 'ambient' ? DateTime.now() : null,
      templateId: request.input('template') || null,
      instruction: request.input('instruction') || null,
      petToken: normalizeToken(request.input('token')),
    })

    DictationRunner.launch(dictation.id, audioPath, `consultation.${extname}`)

    return response.accepted({
      success: true,
      data: { id: dictation.id, status: dictation.status },
    })
  }

  /**
   * GET /vet/consultations/dictations/:id
   * Avancement et résultat d'une dictée.
   */
  async showDictation({ params, response, auth }: HttpContext) {
    const vet = auth.user as any

    // Filtré sur le praticien : un identifiant deviné ne doit ouvrir la dictée
    // de personne d'autre.
    const dictation = await VetDictation.query()
      .where('id', params.id)
      .where('veterinarianId', vet.id)
      .first()

    if (!dictation) {
      return response.notFound({ success: false, message: 'Dictée introuvable' })
    }

    return response.ok({ success: true, data: serializeDictation(dictation) })
  }

  /**
   * GET /vet/consultations/dictations
   * Dictées récentes du praticien, pour se raccrocher après une coupure.
   */
  async listDictations({ response, auth }: HttpContext) {
    const vet = auth.user as any

    const dictations = await VetDictation.query()
      .where('veterinarianId', vet.id)
      .orderBy('createdAt', 'desc')
      .limit(20)

    return response.ok({
      success: true,
      data: { dictations: dictations.map(serializeDictation) },
    })
  }

  /**
   * POST /vet/consultations
   * Enregistre le compte rendu relu dans le dossier médical du patient.
   * body : { token, title, date, sections: [{ key, label, value }] }
   */
  async store({ request, response, auth }: HttpContext) {
    const { token, title, date, sections } = request.only([
      'token',
      'title',
      'date',
      'sections',
    ])

    const vet = auth.user as Veterinarian
    const normalizedToken = normalizeToken(token)
    const pet = normalizedToken ? await findScopedPetByToken(vet.id, normalizedToken) : null

    if (!pet) {
      return response.notFound({
        success: false,
        message: 'Patient non trouvé ou accès révoqué',
      })
    }

    if (!Array.isArray(sections)) {
      return response.badRequest({
        success: false,
        message: 'Compte rendu illisible',
      })
    }

    const service = new ConsultationService()
    const description = service.formatForRecord(sections)

    if (!description) {
      return response.badRequest({
        success: false,
        message: 'Le compte rendu est vide',
      })
    }

    const vetName = vet
      ? [vet.firstName, vet.lastName].filter(Boolean).join(' ') || vet.email
      : null

    const record = await MedicalRecord.create({
      petId: pet.id,
      type: 'visit',
      title: (title ?? '').trim() || 'Consultation',
      description,
      date: date ? DateTime.fromISO(date) : DateTime.now(),
      vetName,
    })

    return response.created({
      success: true,
      data: { id: record.id },
    })
  }

  /**
   * POST /vet/consultations/send-summary
   * Envoie le résumé vulgarisé de la consultation au propriétaire :
   * - Notification in-app Ficana s'il a un compte propriétaire lié,
   * - Email avec la signature du cabinet si une adresse email est disponible.
   */
  async sendClientSummary({ request, response, auth }: HttpContext) {
    const vet = auth.user as Veterinarian
    const token = normalizeToken(request.input('token'))
    const title = String(request.input('title') ?? '').trim() || 'Résumé de consultation'
    const summary = String(request.input('summary') ?? '').trim()

    if (!token) {
      return response.badRequest({ success: false, message: 'Patient requis' })
    }
    if (!summary) {
      return response.badRequest({ success: false, message: 'Le résumé est vide' })
    }

    const pet = await findScopedPetByToken(vet.id, token, (q) => {
      q.preload('user').preload('externalClient')
    })

    if (!pet) {
      return response.notFound({
        success: false,
        message: 'Patient non trouvé ou accès révoqué',
      })
    }

    const appUser = (pet as any).user
    const extClient = (pet as any).externalClient
    const recipientEmail: string | null = appUser?.email || extClient?.email || null
    const recipientName: string =
      [appUser?.firstName, appUser?.lastName].filter(Boolean).join(' ') ||
      [extClient?.firstName, extClient?.lastName].filter(Boolean).join(' ') ||
      recipientEmail ||
      'Propriétaire'

    if (!appUser && !recipientEmail) {
      return response.badRequest({
        success: false,
        message:
          "Ce patient n'a ni compte Ficana ni adresse email renseignée pour recevoir le résumé.",
      })
    }

    const sentVia: Array<'app' | 'dossier' | 'chat' | 'email'> = []
    const praticien = [vet.firstName, vet.lastName].filter(Boolean).join(' ') || vet.email
    const clinique = vet.clinicName || `Dr. ${praticien}`

    // 1. Enregistrer le résumé directement dans le dossier médical de l'animal (visible immédiatement sur mobile)
    try {
      await MedicalRecord.create({
        petId: pet.id,
        type: 'visit',
        title,
        description: summary,
        date: DateTime.now(),
        vetName: clinique,
      })
      sentVia.push('dossier')
    } catch (recordErr) {
      logger.warn({ err: recordErr, petId: pet.id }, '[VetConsultations] Échec ajout dossier médical')
    }

    if (appUser?.id) {
      await UserNotification.create({
        userId: appUser.id,
        type: 'consultation_summary',
        title: `${title} - ${pet.name}`,
        message: summary.slice(0, 500),
        relatedEntityType: 'pet',
        relatedEntityId: pet.id,
        isRead: false,
      })
      sentVia.push('app')

      // 2. Poster aussi dans le chat direct véto <-> propriétaire si une liaison acceptée existe
      try {
        const link = await UserVeterinarian.query()
          .where('user_id', appUser.id)
          .where('veterinarian_id', vet.id)
          .where('status', 'accepted')
          .first()

        if (link) {
          await VetChatMessage.create({
            userVeterinarianId: link.id,
            senderType: 'vet',
            senderId: vet.id,
            content: `${title} (${pet.name})\n\n${summary}`,
            isRead: false,
          })
          link.updatedAt = DateTime.now() as any
          await link.save()
          sentVia.push('chat')
        }
      } catch (chatErr) {
        logger.warn({ err: chatErr, petId: pet.id }, '[VetConsultations] Échec envoi résumé dans le chat')
      }
    }

    if (recipientEmail) {
      try {
        const subject = `${title} — ${pet.name} (${clinique})`
        const body = [
          `Bonjour ${recipientName},`,
          '',
          `Voici le résumé de la consultation de ${pet.name} :`,
          '',
          summary,
          '',
          appUser
            ? 'Retrouvez également ce suivi dans le carnet de santé sur votre application Ficana.'
            : 'Téléchargez l’application Ficana pour retrouver le carnet de santé, les ordonnances et les rappels de soins de votre animal.',
        ].join('\n')

        await mail.send(
          new VetMessageNotification(recipientEmail, subject, body, {
            nom: clinique,
            praticien,
            email: vet.email,
            adresse: [vet.address, vet.postalCode, vet.city].filter(Boolean).join(', ') || null,
            telephone: vet.phone || null,
          })
        )
        sentVia.push('email')
      } catch (error) {
        logger.error({ err: error, petId: pet.id }, 'Échec d’envoi email du résumé consultation')
        if (sentVia.length === 0) {
          return response.internalServerError({
            success: false,
            message: "L'email n'a pas pu être envoyé. Réessayez dans un instant.",
          })
        }
      }
    }

    return response.ok({
      success: true,
      data: { sentVia, recipientName, recipientEmail },
      message:
        sentVia.includes('app') && sentVia.includes('email')
          ? 'Résumé envoyé sur l’app Ficana et par email.'
          : sentVia.includes('app')
            ? 'Résumé envoyé sur l’app Ficana du propriétaire.'
            : `Résumé envoyé par email à ${recipientEmail}.`,
    })
  }
}
