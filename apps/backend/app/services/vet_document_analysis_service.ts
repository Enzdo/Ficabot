import { readFile } from 'node:fs/promises'
import { inflateSync } from 'node:zlib'
import { DateTime } from 'luxon'
import logger from '@adonisjs/core/services/logger'
import { chatClient, chatModel } from '#services/ai_gateway'
import type Pet from '#models/pet'

export interface VetDocumentParameter {
  group: string
  name: string
  value: string
  referenceRange: string | null
  status: 'low' | 'normal' | 'high' | 'unknown'
}

export interface VetDocumentAnalysis {
  documentType: 'lab_result' | 'xray' | 'ultrasound' | 'report' | 'other'
  title: string
  examDate: string | null
  labOrClinic: string | null
  summary: string
  parameters: VetDocumentParameter[]
  findings: string[]
  attentionPoints: string[]
  clinicalTracks: string[]
  disclaimer: string
}

const IMAGE_MIME: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
}

const DEFAULT_DISCLAIMER =
  "Aide à la lecture générée par IA. L'interprétation clinique et la décision thérapeutique appartiennent exclusivement au vétérinaire."

/**
 * Extracteur texte PDF de secours (sans dépendance externe).
 *
 * Utilisé uniquement si le fournisseur IA refuse l'envoi direct du PDF en
 * pièce jointe multimodale : décompresse les flux FlateDecode et lit les
 * chaînes de texte des opérateurs PDF `Tj`/`TJ`.
 */
function extractBasicPdfText(buffer: Buffer): string {
  const raw = buffer.toString('latin1')
  const chunks: string[] = []

  const extractOperators = (content: string) => {
    const parenRegex = /\(([^()\\]*(?:\\.[^()\\]*)*)\)\s*Tj/g
    let m: RegExpExecArray | null
    while ((m = parenRegex.exec(content)) !== null) {
      const text = m[1]
        .replace(/\\n/g, '\n')
        .replace(/\\r/g, '')
        .replace(/\\t/g, ' ')
        .replace(/\\([()\\])/g, '$1')
        .trim()
      if (text) chunks.push(text)
    }

    const arrayRegex = /\[([^\]]+)\]\s*TJ/g
    while ((m = arrayRegex.exec(content)) !== null) {
      const inner = m[1]
      const parts: string[] = []
      const itemRegex = /\(([^()\\]*(?:\\.[^()\\]*)*)\)/g
      let im: RegExpExecArray | null
      while ((im = itemRegex.exec(inner)) !== null) {
        parts.push(im[1].replace(/\\([()\\])/g, '$1'))
      }
      const line = parts.join('').trim()
      if (line) chunks.push(line)
    }
  }

  extractOperators(raw)

  const streamRegex = /stream\r?\n([\s\S]*?)\r?\nendstream/g
  let sm: RegExpExecArray | null
  while ((sm = streamRegex.exec(raw)) !== null) {
    try {
      const inflated = inflateSync(Buffer.from(sm[1], 'latin1')).toString('latin1')
      extractOperators(inflated)
    } catch {
      // Flux non compressé en FlateDecode ou image binaire : ignoré.
    }
  }

  return chunks.join('\n').slice(0, 24000)
}

/**
 * Analyse multimodale d'un document vétérinaire (résultat d'analyse sanguine /
 * biochimie / hématologie en PDF ou photo, cliché radiographique, échographie,
 * compte rendu externe).
 *
 * Le résultat est structuré en JSON pour être affiché lisiblement dans la fiche
 * patient (tableau des paramètres avec statut Bas/Normal/Élevé, points
 * d'attention, synthèse) et réutilisable par l'assistant IA.
 */
export default class VetDocumentAnalysisService {
  private client = chatClient()

  private buildSystemPrompt(category: string, pet: Pet | null): string {
    const speciesLabel =
      pet?.species === 'dog'
        ? 'Chien'
        : pet?.species === 'cat'
          ? 'Chat'
          : pet?.species === 'nac'
            ? 'NAC'
            : pet?.species || 'espèce non précisée'

    const ageStr = pet?.birthDate
      ? `${Math.max(0, Math.floor(DateTime.now().diff(pet.birthDate, 'years').years))} ans`
      : null

    const patientContext = pet
      ? `Patient concerné : ${pet.name} (${speciesLabel}${pet.breed ? `, ${pet.breed}` : ''}${ageStr ? `, ${ageStr}` : ''}${pet.weight ? `, ${pet.weight} kg` : ''}).`
      : 'Aucun contexte patient spécifique fourni.'

    return [
      'Tu es un assistant spécialisé en médecine vétérinaire qui aide un praticien à lire et synthétiser un document clinique (bilan sanguin hématologie/biochimie, analyse urinaire, cliché radiographique, échographie ou compte rendu).',
      '',
      patientContext,
      `Catégorie indiquée par le cabinet : ${category || 'other'}.`,
      '',
      'Règles strictes :',
      '- Lis TOUTES les valeurs visibles avec précision. Ne invente jamais une valeur ni une norme absente du document.',
      "- Pour un résultat d'analyse (hématologie, biochimie, ionogramme, etc.), extrais chaque paramètre dans `parameters` avec son groupe (ex. « Biochimie », « Hématologie »), son nom, sa valeur + unité, sa plage de référence telle qu'imprimée, et son statut (`low`, `normal`, `high`, ou `unknown` si la valeur ou la norme est vide/illisible).",
      "- Pour un cliché radiographique ou une échographie, laisse `parameters` vide et détaille de manière structurée et prudente les observations radiographiques visibles (qualité du cliché / incidence, silhouettes organiques, zones d'intérêt, anomalies éventuelles) dans `findings` et `attentionPoints`.",
      "- Tu n'affirmes jamais un diagnostic définitif : formule des pistes cliniques à envisager dans `clinicalTracks`.",
      '- Réponds UNIQUEMENT avec un objet JSON valide, en français, respectant exactement ce schéma :',
      '{',
      '  "documentType": "lab_result" | "xray" | "ultrasound" | "report" | "other",',
      '  "title": "Titre court et explicite (ex. Bilan hématologie & biochimie)",',
      '  "examDate": "AAAA-MM-JJ ou null si non trouvée",',
      '  "labOrClinic": "Nom du laboratoire ou de la clinique ou null",',
      '  "summary": "Synthèse clinique factuelle en 2 à 4 phrases.",',
      '  "parameters": [',
      '    { "group": "Biochimie", "name": "Phosphatase alcaline", "value": "< 14 U/l", "referenceRange": "[13-83]", "status": "normal" }',
      '  ],',
      '  "findings": ["Observation clé 1", "Observation clé 2"],',
      '  "attentionPoints": ["Valeur hors norme ou point de vigilance (vide si tout est dans les normes)"],',
      '  "clinicalTracks": ["Piste clinique ou contrôle complémentaire à envisager"]',
      '}',
    ].join('\n')
  }

  private normalize(raw: any, fallbackCategory: string): VetDocumentAnalysis {
    const validDocTypes = ['lab_result', 'xray', 'ultrasound', 'report', 'other'] as const
    const validStatuses = ['low', 'normal', 'high', 'unknown'] as const

    const documentType = validDocTypes.includes(raw?.documentType)
      ? raw.documentType
      : fallbackCategory === 'lab_result' || fallbackCategory === 'xray' || fallbackCategory === 'report'
        ? fallbackCategory
        : 'other'

    const parameters: VetDocumentParameter[] = Array.isArray(raw?.parameters)
      ? raw.parameters
          .filter((p: any) => p && typeof p.name === 'string' && p.name.trim())
          .map((p: any) => ({
            group: String(p.group ?? 'Paramètres').trim() || 'Paramètres',
            name: String(p.name).trim(),
            value: String(p.value ?? '—').trim() || '—',
            referenceRange: p.referenceRange ? String(p.referenceRange).trim() : null,
            status: validStatuses.includes(p.status) ? p.status : 'unknown',
          }))
      : []

    const toStringArray = (arr: unknown): string[] =>
      Array.isArray(arr)
        ? arr.map((item) => String(item ?? '').trim()).filter(Boolean)
        : []

    return {
      documentType,
      title: String(raw?.title ?? '').trim() || 'Analyse de document vétérinaire',
      examDate: raw?.examDate ? String(raw.examDate).trim() : null,
      labOrClinic: raw?.labOrClinic ? String(raw.labOrClinic).trim() : null,
      summary:
        String(raw?.summary ?? '').trim() ||
        'Document analysé. Vérifiez les éléments extraits ci-dessous.',
      parameters,
      findings: toStringArray(raw?.findings),
      attentionPoints: toStringArray(raw?.attentionPoints),
      clinicalTracks: toStringArray(raw?.clinicalTracks),
      disclaimer: DEFAULT_DISCLAIMER,
    }
  }

  private parseJsonResponse(content: string | null | undefined): any {
    const cleaned = (content ?? '')
      .trim()
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/```$/i, '')
      .trim()
    return JSON.parse(cleaned)
  }

  async analyze(params: {
    filePath: string
    fileName: string
    fileType: string
    category: string
    pet: Pet | null
  }): Promise<VetDocumentAnalysis> {
    const ext = (params.fileType || '').toLowerCase().replace(/^\./, '')
    const buffer = await readFile(params.filePath)
    const systemPrompt = this.buildSystemPrompt(params.category, params.pet)
    const model = chatModel('gpt-4o')

    // 1. Images (clichés radio, échographies, photos d'analyses)
    if (IMAGE_MIME[ext]) {
      const mime = IMAGE_MIME[ext]
      const dataUrl = `data:${mime};base64,${buffer.toString('base64')}`

      const completion = await this.client.chat.completions.create({
        model,
        temperature: 0.1,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: systemPrompt },
          {
            role: 'user',
            content: [
              {
                type: 'text',
                text: `Analyse ce document vétérinaire (${params.fileName}) et retourne le JSON structuré.`,
              },
              {
                type: 'image_url',
                image_url: { url: dataUrl, detail: 'high' },
              },
            ],
          },
        ],
      })

      const parsed = this.parseJsonResponse(completion.choices[0]?.message?.content)
      return this.normalize(parsed, params.category)
    }

    // 2. Documents PDF : envoi multimodal direct (gère aussi les PDF scannés),
    // avec repli sur extraction texte locale si le fournisseur refuse `type: 'file'`.
    if (ext === 'pdf') {
      const pdfDataUrl = `data:application/pdf;base64,${buffer.toString('base64')}`
      try {
        const completion = await this.client.chat.completions.create({
          model,
          temperature: 0.1,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: systemPrompt },
            {
              role: 'user',
              content: [
                {
                  type: 'text',
                  text: `Analyse ce document PDF vétérinaire (${params.fileName}) et retourne le JSON structuré.`,
                },
                {
                  type: 'file',
                  file: {
                    filename: params.fileName || 'document.pdf',
                    file_data: pdfDataUrl,
                  },
                } as any,
              ],
            },
          ],
        })

        const parsed = this.parseJsonResponse(completion.choices[0]?.message?.content)
        return this.normalize(parsed, params.category)
      } catch (multimodalError) {
        logger.warn(
          { err: multimodalError, fileName: params.fileName },
          'Envoi PDF direct refusé par le modèle, repli sur extraction texte locale'
        )

        const extractedText = extractBasicPdfText(buffer)
        if (!extractedText.trim()) {
          throw new Error(
            "Ce PDF semble être une image scannée qui n'a pas pu être lue par le fournisseur IA."
          )
        }

        const completion = await this.client.chat.completions.create({
          model,
          temperature: 0.1,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: systemPrompt },
            {
              role: 'user',
              content: `Voici le texte extrait du document PDF vétérinaire « ${params.fileName} » :\n\n${extractedText}\n\nRetourne le JSON structuré.`,
            },
          ],
        })

        const parsed = this.parseJsonResponse(completion.choices[0]?.message?.content)
        return this.normalize(parsed, params.category)
      }
    }

    throw new Error(
      `Format « .${ext || 'inconnu'} » non pris en charge pour l'analyse IA (utilisez PDF, JPG, PNG ou WEBP).`
    )
  }

  /**
   * Formate une analyse validée en texte lisible pour l'enregistrement dans
   * le dossier médical (`MedicalRecord`) ou le contexte de l'assistant IA.
   */
  formatForMedicalRecord(analysis: VetDocumentAnalysis, fileName: string): string {
    const lines: string[] = []
    if (analysis.labOrClinic || analysis.examDate) {
      lines.push(
        [analysis.labOrClinic, analysis.examDate ? `Date : ${analysis.examDate}` : null]
          .filter(Boolean)
          .join(' — ')
      )
      lines.push('')
    }

    lines.push('Synthèse')
    lines.push(analysis.summary)

    if (analysis.parameters.length > 0) {
      lines.push('')
      lines.push('Paramètres mesurés')
      const groups = new Map<string, VetDocumentParameter[]>()
      for (const p of analysis.parameters) {
        const list = groups.get(p.group) ?? []
        list.push(p)
        groups.set(p.group, list)
      }
      for (const [group, items] of groups.entries()) {
        lines.push(`${group} :`)
        for (const p of items) {
          const flag =
            p.status === 'high' ? ' [ÉLEVÉ]' : p.status === 'low' ? ' [BAS]' : ''
          const ref = p.referenceRange ? ` (normes ${p.referenceRange})` : ''
          lines.push(`- ${p.name} : ${p.value}${ref}${flag}`)
        }
      }
    }

    if (analysis.findings.length > 0) {
      lines.push('')
      lines.push('Observations')
      for (const f of analysis.findings) lines.push(`- ${f}`)
    }

    if (analysis.attentionPoints.length > 0) {
      lines.push('')
      lines.push("Points d'attention")
      for (const a of analysis.attentionPoints) lines.push(`- ${a}`)
    }

    if (analysis.clinicalTracks.length > 0) {
      lines.push('')
      lines.push('Pistes à envisager')
      for (const t of analysis.clinicalTracks) lines.push(`- ${t}`)
    }

    lines.push('')
    lines.push(`Document source : ${fileName}`)
    return lines.join('\n')
  }
}
