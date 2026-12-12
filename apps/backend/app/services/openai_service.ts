import OpenAI from 'openai'
import type Pet from '#models/pet'
import type ChatMessage from '#models/chat_message'
import type HealthBook from '#models/health_book'
import { chatClient, chatModel } from '#services/ai_gateway'

export default class OpenAIService {
  private client: OpenAI

  constructor() {
    this.client = chatClient()
  }

  async chat(params: {
    userMessage: string
    pet: Pet | null
    previousMessages: ChatMessage[]
    healthBook?: HealthBook | null
    language?: string
    enableActions?: boolean
  }): Promise<{
    message: string
    pendingAction?: {
      name: string
      arguments: any
      confirmationMessage: string
    }
  }> {
    const { userMessage, pet, previousMessages, healthBook = null, language = 'fr', enableActions = true } = params
    const systemPrompt = this.buildSystemPrompt(pet, healthBook, language)

    const messages: OpenAI.Chat.ChatCompletionMessageParam[] = [
      { role: 'system', content: systemPrompt },
    ]

    for (const msg of previousMessages) {
      messages.push({
        role: msg.role as 'user' | 'assistant',
        content: msg.message,
      })
    }

    messages.push({ role: 'user', content: userMessage.slice(0, 2000) })

    try {
      // Import AI Actions Service for function definitions
      const AiActionsService = (await import('#services/ai_actions_service')).default
      const aiActions = new AiActionsService()

      const tools: OpenAI.Chat.ChatCompletionTool[] | undefined = enableActions && pet
        ? aiActions.getAvailableActions().map(action => ({
          type: 'function' as const,
          function: {
            name: action.name,
            description: action.description,
            parameters: action.parameters
          }
        }))
        : undefined

      const response = await this.client.chat.completions.create({
        model: chatModel('gpt-4o-mini'),
        messages,
        max_tokens: 800,
        temperature: 0.7,
        tools,
        tool_choice: tools ? 'auto' : undefined
      })

      const choice = response.choices[0]

      // Check if AI wants to call a function
      if (choice.message.tool_calls && choice.message.tool_calls.length > 0) {
        const toolCall = choice.message.tool_calls[0]
        const functionName = toolCall.function.name
        const functionArgs = JSON.parse(toolCall.function.arguments)

        // Generate confirmation message
        const confirmationMessage = aiActions.generateConfirmationMessage(functionName, functionArgs, pet)

        // Create a contextual message explaining what the AI wants to do
        const explanationMessage = choice.message.content ||
          `D'accord, je peux vous aider avec ça. ${confirmationMessage}`

        return {
          message: explanationMessage,
          pendingAction: {
            name: functionName,
            arguments: functionArgs,
            confirmationMessage
          }
        }
      }

      // Normal response without function call
      return {
        message: choice.message?.content || 'Désolé, je n\'ai pas pu générer de réponse.'
      }
    } catch (error) {
      console.error('OpenAI API error:', error)
      return {
        message: "Désolé, je rencontre des difficultés techniques pour répondre pour le moment. Veuillez vérifier que la clé API OpenAI est bien configurée."
      }
    }
  }

  async analyzeHealthBookPhoto(
    imageBase64: string,
    petSpecies: 'dog' | 'cat' | 'nac'
  ): Promise<object> {
    const speciesLabel =
      petSpecies === 'dog' ? 'chien' : petSpecies === 'cat' ? 'chat' : 'NAC (nouveau animal de compagnie)'
    const systemPrompt = `Tu es un assistant spécialisé dans l'extraction de données de carnets de santé d'animaux.
Analyse cette photo d'un carnet de santé de ${speciesLabel} et extrait toutes les informations visibles.

Retourne UNIQUEMENT un objet JSON valide avec les champs suivants (laisse null si non visible):
{
  "identification": { "number": string|null, "type": "microchip"|"tattoo"|null, "date": "YYYY-MM-DD"|null, "location": string|null },
  "passport": { "number": string|null, "issueDate": "YYYY-MM-DD"|null, "issueLocation": string|null },
  "vaccines": [{ "name": string, "date": "YYYY-MM-DD", "batchNumber": string|null, "vetName": string|null, "nextDueDate": "YYYY-MM-DD"|null }],
  "antiparasitics": [{ "productName": string, "type": "flea"|"tick"|"both", "date": "YYYY-MM-DD", "nextDueDate": "YYYY-MM-DD"|null }],
  "dewormings": [{ "productName": string, "date": "YYYY-MM-DD", "nextDueDate": "YYYY-MM-DD"|null }],
  "allergies": [{ "allergen": string, "severity": "mild"|"moderate"|"severe"|null }],
  "weightHistory": [{ "weight": number, "date": "YYYY-MM-DD" }],
  "bloodType": string|null,
  "isSterilized": boolean|null,
  "sterilizationDate": "YYYY-MM-DD"|null
}

IMPORTANT: Retourne UNIQUEMENT le JSON, sans texte avant ou après.`

    try {
      const response = await this.client.chat.completions.create({
        model: chatModel('gpt-4o'),
        messages: [
          { role: 'system', content: systemPrompt },
          {
            role: 'user',
            content: [
              { type: 'text', text: 'Analyse cette photo du carnet de santé et extrait les données en JSON.' },
              { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${imageBase64}` } },
            ],
          },
        ],
        max_tokens: 2000,
        temperature: 0.1,
      })

      const content = response.choices[0]?.message?.content || '{}'
      const jsonMatch = content.match(/\{[\s\S]*\}/)
      if (jsonMatch) {
        return JSON.parse(jsonMatch[0])
      }
      return {}
    } catch (error) {
      console.error('OpenAI Vision API error:', error)
      throw new Error('Erreur lors de l\'analyse de l\'image')
    }
  }

  private buildSystemPrompt(pet: Pet | null, healthBook: HealthBook | null = null, language: string = 'fr'): string {
    const langName = language === 'en' ? 'English' : language === 'de' ? 'German' : 'French'

    let prompt = `Tu es un assistant vétérinaire virtuel bienveillant et compétent appelé Votre Assistant Virtuel.
Tu aides les propriétaires d'animaux de compagnie avec des conseils sur la santé, le bien-être et les soins de leurs animaux.

Règles importantes:
- Sois toujours empathique et rassurant
- Donne des conseils généraux mais rappelle toujours de consulter un vétérinaire pour les cas sérieux
- Réponds en ${langName} (${language})
- Sois concis mais informatif
- N'hésite pas à poser des questions de suivi si nécessaire
- Utilise les données du carnet de santé pour donner des réponses précises et personnalisées
- Pour les rappels de vaccins, base-toi sur les dates des derniers vaccins et les recommandations standards`

    if (pet) {
      const speciesLabel =
        pet.species === 'dog' ? 'Chien' : pet.species === 'cat' ? 'Chat' : 'NAC (nouveau animal de compagnie)'
      prompt += `\n\nContexte de l'animal concerné:
- Nom: ${pet.name}
- Espèce: ${speciesLabel}
${pet.breed ? `- Race: ${pet.breed}` : ''}
${pet.birthDate ? `- Date de naissance: ${pet.birthDate.toFormat('dd/MM/yyyy')}` : ''}
${pet.weight ? `- Poids actuel: ${pet.weight} kg` : ''}`

      if (pet.species === 'nac') {
        prompt += `\n\n⚠️ IMPORTANT — NAC: Cet animal est un NAC. Tes connaissances sur les NAC (lapins, rongeurs, furets, oiseaux, reptiles…) sont moins fiables que pour chien/chat. Précise systématiquement à l'utilisateur que pour un NAC il est préférable de consulter un vétérinaire spécialisé NAC. Évite les doses précises de médicaments sans validation vétérinaire. Si la race exacte (ex: lapin nain, hamster syrien, perruche…) est indiquée dans le champ Race, adapte ta réponse à cette espèce précise.`
      }
    }

    if (healthBook) {
      const hb = healthBook.toJSON()

      prompt += `\n\n=== CARNET DE SANTÉ ===`

      // Identification
      if (hb.identification?.number) {
        prompt += `\n\nIdentification:
- N° ${hb.identification.type === 'microchip' ? 'Puce' : 'Tatouage'}: ${hb.identification.number}
${hb.identification.date ? `- Date: ${hb.identification.date}` : ''}`
      }

      // Stérilisation
      if (hb.sterilization) {
        prompt += `\n\nStérilisation: ${hb.sterilization.isSterilized ? 'Oui' : 'Non'}${hb.sterilization.date ? ` (${hb.sterilization.date})` : ''}`
      }

      // Groupe sanguin
      if (hb.bloodType) {
        prompt += `\nGroupe sanguin: ${hb.bloodType}`
      }

      // Vaccins
      if (hb.vaccines?.length) {
        prompt += `\n\nVaccins (${hb.vaccines.length}):`
        for (const v of hb.vaccines) {
          prompt += `\n- ${v.name}: ${v.date}${v.nextDueDate ? ` (prochain rappel: ${v.nextDueDate})` : ''}`
        }
      }

      // Antiparasitaires
      if (hb.antiparasitics?.length) {
        prompt += `\n\nAntiparasitaires (${hb.antiparasitics.length}):`
        for (const a of hb.antiparasitics) {
          prompt += `\n- ${a.productName}: ${a.date}${a.nextDueDate ? ` (prochain: ${a.nextDueDate})` : ''}`
        }
      }

      // Vermifuges
      if (hb.dewormings?.length) {
        prompt += `\n\nVermifuges (${hb.dewormings.length}):`
        for (const d of hb.dewormings) {
          prompt += `\n- ${d.productName}: ${d.date}${d.nextDueDate ? ` (prochain: ${d.nextDueDate})` : ''}`
        }
      }

      // Allergies
      if (hb.allergies?.length) {
        prompt += `\n\nAllergies connues:`
        for (const a of hb.allergies) {
          prompt += `\n- ${a.allergen}${a.severity ? ` (${a.severity})` : ''}`
        }
      }

      // Maladies chroniques
      if (hb.chronicConditions?.length) {
        prompt += `\n\nMaladies chroniques:`
        for (const c of hb.chronicConditions) {
          prompt += `\n- ${c.name}${c.diagnosisDate ? ` (depuis ${c.diagnosisDate})` : ''}`
        }
      }

      // Médicaments en cours
      if (hb.medications?.length) {
        prompt += `\n\nMédicaments en cours:`
        for (const m of hb.medications) {
          prompt += `\n- ${m.name}: ${m.dosage}${m.frequency ? `, ${m.frequency}` : ''}`
        }
      }

      // Historique poids (dernières entrées)
      if (hb.weightHistory?.length) {
        const recentWeights = hb.weightHistory.slice(-5)
        prompt += `\n\nHistorique poids récent:`
        for (const w of recentWeights) {
          prompt += `\n- ${w.date}: ${w.weight} kg`
        }
      }

      // Assurance
      if (hb.insurance?.company) {
        prompt += `\n\nAssurance: ${hb.insurance.company}${hb.insurance.expiryDate ? ` (expire: ${hb.insurance.expiryDate})` : ''}`
      }

      // Vétérinaire d'urgence
      if (hb.emergencyVet?.name) {
        prompt += `\n\nVétérinaire d'urgence: ${hb.emergencyVet.name}${hb.emergencyVet.phone ? ` - ${hb.emergencyVet.phone}` : ''}`
      }

      prompt += `\n\n=== FIN CARNET DE SANTÉ ===`
    }

    return prompt
  }
}
