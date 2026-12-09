import OpenAI from 'openai'
import { toFile } from 'openai/uploads'
import type Pet from '#models/pet'
import { type ConsultationTemplate } from '#services/consultation_templates'
import { resolveTemplate } from '#services/report_template_resolver'
import { chatClient, chatModel, transcriptionClient } from '#services/ai_gateway'
import type { ConsultationMode } from '#models/vet_dictation'

/**
 * Une rubrique remplie du compte rendu, prête à être relue.
 * L'ordre suit celui du modèle choisi.
 */
export interface DraftSection {
  key: string
  label: string
  value: string
}

export interface SuggestedReminder {
  title: string
  type: 'vaccine' | 'deworming' | 'antiparasitic' | 'checkup' | 'other'
  daysFromNow: number
}

export interface ConsultationDraft {
  title: string
  templateId: string
  mode: ConsultationMode
  sections: DraftSection[]
  /** Résumé clair et bienveillant destiné au propriétaire (app Ficana / email). */
  clientSummary: string
  /** Rappel de suivi proposé si un contrôle, vaccin ou traitement à revoir a été mentionné. */
  suggestedReminder: SuggestedReminder | null
}

/** Langues proposées à la dictée. Whisper est bien meilleur quand on la lui impose. */
export const DICTATION_LANGUAGES = [
  { code: 'fr', label: 'Français (France)' },
  { code: 'en', label: 'English' },
  { code: 'es', label: 'Español' },
  { code: 'de', label: 'Deutsch' },
  { code: 'nl', label: 'Nederlands' },
] as const

const VALID_REMINDER_TYPES = ['vaccine', 'deworming', 'antiparasitic', 'checkup', 'other'] as const

export default class ConsultationService {
  private client: OpenAI
  private transcription: OpenAI

  constructor() {
    // Deux clients : la transcription ne peut pas passer par OpenRouter.
    this.transcription = transcriptionClient()
    this.client = chatClient()
  }

  /**
   * Transcription de la dictée ou de la consultation en direct.
   * La langue est imposée : laisser le modèle deviner produit des bascules
   * sur les termes latins et les noms de molécules.
   */
  async transcribe(
    audio: Buffer,
    filename: string,
    language = 'fr',
    mode: ConsultationMode = 'dictation'
  ): Promise<string> {
    const file = await toFile(audio, filename)

    const prompt =
      mode === 'ambient'
        ? "Dialogue en consultation vétérinaire entre un praticien et le propriétaire d'un animal. " +
          "Vocabulaire médical vétérinaire, symptômes décrits par le propriétaire, examen clinique, races d'animaux, noms de molécules, posologies."
        : 'Consultation vétérinaire dictée par un praticien. Vocabulaire médical vétérinaire, ' +
          "races d'animaux, noms de molécules, posologies."

    const result = await this.transcription.audio.transcriptions.create({
      file,
      model: 'whisper-1',
      language,
      prompt,
    })

    return result.text?.trim() ?? ''
  }

  /**
   * Mise en forme de la transcription selon le modèle choisi.
   *
   * Produit en une passe le double livrable :
   * 1. Le compte rendu clinique structuré pour le vétérinaire.
   * 2. Un résumé clair et vulgarisé pour le propriétaire (app Ficana / email)
   *    + un éventuel rappel de suivi suggéré.
   *
   * En mode `ambient` (consultation en direct), le tri perso / pro est appliqué
   * pour écarter automatiquement le bavardage sans lien clinique.
   */
  async structure(
    transcript: string,
    pet: Pet | null,
    options: {
      templateId?: string
      instruction?: string
      veterinarianId?: number
      mode?: ConsultationMode
    } = {}
  ): Promise<ConsultationDraft> {
    const template: ConsultationTemplate = await resolveTemplate(
      options.templateId,
      options.veterinarianId
    )
    const instruction = (options.instruction ?? '').trim()
    const mode: ConsultationMode = options.mode === 'ambient' ? 'ambient' : 'dictation'

    const petContext = pet
      ? `Patient : ${pet.name}${pet.breed ? `, ${pet.breed}` : ''}${pet.species ? ` (${pet.species})` : ''}.`
      : 'Patient non identifié.'

    const sectionList = template.sections
      .map((s) => `- ${s.key} — ${s.label} : ${s.hint}`)
      .join('\n')

    const ambientRules =
      mode === 'ambient'
        ? [
            '- MODE CONSULTATION EN DIRECT (véto + propriétaire) :',
            '  * Dissocie strictement le PRO du PERSO : ignore totalement les salutations, bavardages personnels, météo, anecdotes ou discussions hors sujet sans valeur médicale.',
            "  * Distingue ce que rapporte le propriétaire (motif / anamnèse) de ce que constate l'examen clinique et de ce que décide le vétérinaire (traitement, plan, suivi).",
          ].join('\n')
        : ''

    const systemPrompt = [
      mode === 'ambient'
        ? "Tu transformes l'enregistrement d'une consultation vétérinaire (dialogue entre praticien et propriétaire) en compte rendu clinique ET en résumé pour le propriétaire."
        : "Tu mets en forme la dictée d'un vétérinaire en compte rendu de consultation ET en résumé pour le propriétaire.",
      `Modèle demandé : ${template.label}.`,
      '',
      'Règles absolues :',
      "- N'ajoute aucune information qui n'a pas été dite. Pas de diagnostic, pas de posologie,",
      "  pas d'examen complémentaire que le praticien n'a pas mentionné.",
      "- Si une rubrique n'est pas abordée, renvoie une chaîne vide.",
      '- Reformule pour la lisibilité (phrases complètes, ponctuation), sans changer le sens',
      '  ni le niveau de certitude. « je pars sur » reste une hypothèse, pas un diagnostic.',
      '- Conserve les chiffres, doses et durées exactement tels qu’énoncés.',
      '- Pour les rubriques cliniques : rédige au style clinique, sans formule de politesse.',
      ambientRules,
      '',
      petContext,
      '',
      'Rubriques cliniques attendues :',
      sectionList,
      '',
      'Livrables complémentaires pour le lien propriétaire (app Ficana) :',
      '- "clientSummary" : résumé clair, rassurant et vulgarisé (4 à 8 lignes max) à remettre au propriétaire : ce qui a été observé aujourd’hui, les consignes/traitements exacts s’ils ont été mentionnés, les signes qui doivent amener à recontacter la clinique si évoqués, et la suite prévue. Sans jargon technique inutile, sans rien inventer.',
      '- "suggestedReminder" : UNIQUEMENT si un contrôle, rappel vaccinal, vermifuge, antiparasitaire ou suivi daté a été mentionné, renvoie un objet `{ "title": "ex. Contrôle otite", "type": "vaccine"|"deworming"|"antiparasitic"|"checkup"|"other", "daysFromNow": nombre_de_jours }`. Sinon renvoie `null`.',
      '',
      instruction
        ? `Consigne supplémentaire du praticien, à respecter sans jamais contredire les règles ci-dessus : ${instruction}`
        : '',
      '',
      'Réponds uniquement par un objet JSON avec les clés : "title" (résumé de 3 à 6 mots),',
      'chaque clé de rubrique listée ci-dessus, "clientSummary", et "suggestedReminder".',
    ]
      .filter(Boolean)
      .join('\n')

    const completion = await this.client.chat.completions.create({
      model: chatModel('gpt-4o-mini'),
      temperature: 0.2,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: transcript },
      ],
    })

    const raw = completion.choices[0]?.message?.content ?? '{}'

    let parsed: Record<string, unknown> = {}
    try {
      parsed = JSON.parse(raw)
    } catch {
      return {
        title: 'Consultation',
        templateId: template.id,
        mode,
        sections: template.sections.map((s, i) => ({
          key: s.key,
          label: s.label,
          value: i === 0 ? transcript : '',
        })),
        clientSummary: '',
        suggestedReminder: null,
      }
    }

    const clean = (v: unknown) => (typeof v === 'string' ? v.trim() : '')

    let suggestedReminder: SuggestedReminder | null = null
    const rawRem = parsed.suggestedReminder as Record<string, unknown> | null | undefined
    if (rawRem && typeof rawRem === 'object') {
      const title = clean(rawRem.title)
      const days = Number(rawRem.daysFromNow)
      const type = VALID_REMINDER_TYPES.includes(rawRem.type as any)
        ? (rawRem.type as SuggestedReminder['type'])
        : 'checkup'
      if (title && Number.isFinite(days) && days >= 1 && days <= 730) {
        suggestedReminder = { title, type, daysFromNow: Math.round(days) }
      }
    }

    return {
      title: clean(parsed.title) || 'Consultation',
      templateId: template.id,
      mode,
      sections: template.sections.map((s) => ({
        key: s.key,
        label: s.label,
        value: clean(parsed[s.key]),
      })),
      clientSummary: clean(parsed.clientSummary),
      suggestedReminder,
    }
  }

  /**
   * Rendu texte du compte rendu, tel qu'il est stocké dans
   * `medical_records.description` et relu dans les dossiers médicaux.
   */
  formatForRecord(sections: DraftSection[]): string {
    return sections
      .filter((s) => s.value && s.value.trim().length > 0)
      .map((s) => `${s.label}\n${s.value.trim()}`)
      .join('\n\n')
  }
}
