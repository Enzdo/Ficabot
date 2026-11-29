import { randomUUID } from 'node:crypto'
import type { HttpContext } from '@adonisjs/core/http'
import { DateTime } from 'luxon'
import mail from '@adonisjs/mail/services/main'
import UserVeterinarian from '#models/user_veterinarian'
import VetExternalClient from '#models/vet_external_client'
import User from '#models/user'
import Pet from '#models/pet'
import VetInvoice from '#models/vet_invoice'
import VetPayment from '#models/vet_payment'
import Veterinarian from '#models/veterinarian'
import VetClientInviteNotification from '#mails/vet_client_invite_notification'
import VetClientAppInviteNotification from '#mails/vet_client_app_invite_notification'
import logger from '@adonisjs/core/services/logger'

async function ensurePetsHaveVetToken(userId: number) {
  const pets = await Pet.query().where('userId', userId).whereNull('vetToken')
  for (const pet of pets) {
    pet.vetToken = randomUUID()
    await pet.save()
  }
}

export default class VetClientsController {
  /**
   * List all clients for the authenticated veterinarian
   * Returns: { clients, prospects, external }
   */
  async index({ response, auth }: HttpContext) {
    const vet = auth.user as Veterinarian

    const links = await UserVeterinarian.query()
      .where('veterinarian_id', vet.id)
      .preload('user', (query) => {
        query.preload('pets')
      })
      .orderBy('created_at', 'desc')

    const externalClients = await VetExternalClient.query()
      .where('veterinarian_id', vet.id)
      .orderBy('created_at', 'desc')

    const mapLink = (link: UserVeterinarian) => ({
      id: link.id,
      status: link.status,
      initiatedBy: link.initiatedBy,
      isPrimary: link.isPrimary,
      note: link.note,
      createdAt: link.createdAt,
      user: {
        id: link.user.id,
        email: link.user.email,
        firstName: link.user.firstName,
        lastName: link.user.lastName,
        phone: link.user.phone,
        avatarUrl: link.user.avatarUrl,
        petsCount: link.user.pets?.length || 0,
        // Les animaux, et pas seulement leur nombre : les formulaires
        // d'hospitalisation et de rappel proposent l'animal une fois le client
        // choisi, ce qui évite de retaper un nom déjà connu du logiciel.
        pets: (link.user.pets || []).map((pet) => ({
          id: pet.id,
          name: pet.name,
          species: pet.species,
          breed: pet.breed,
          vetToken: pet.vetToken,
        })),
      },
    })

    return response.ok({
      success: true,
      data: {
        clients: links
          .filter((l) => l.status === 'accepted')
          .map(mapLink),
        prospects: links
          .filter((l) => l.status === 'pending' && l.initiatedBy === 'user')
          .map(mapLink),
        sentInvitations: links
          .filter((l) => l.status === 'pending' && l.initiatedBy === 'vet')
          .map(mapLink),
        external: externalClients.map((c) => ({
          id: c.id,
          email: c.email,
          firstName: c.firstName,
          lastName: c.lastName,
          phone: c.phone,
          notes: c.notes,
          inviteSentAt: c.inviteSentAt,
          createdAt: c.createdAt,
        })),
      },
    })
  }

  /**
   * Get prospects (users who requested to link with this vet)
   */
  async prospects({ response, auth }: HttpContext) {
    const vet = auth.user as Veterinarian

    const links = await UserVeterinarian.query()
      .where('veterinarian_id', vet.id)
      .where('status', 'pending')
      .where('initiated_by', 'user')
      .preload('user')
      .orderBy('created_at', 'desc')

    return response.ok({
      success: true,
      data: links.map((link) => ({
        id: link.id,
        note: link.note,
        createdAt: link.createdAt,
        user: {
          id: link.user.id,
          email: link.user.email,
          firstName: link.user.firstName,
          lastName: link.user.lastName,
          phone: link.user.phone,
        },
      })),
    })
  }

  /**
   * Get all external clients for the vet
   */
  async external({ response, auth }: HttpContext) {
    const vet = auth.user as Veterinarian

    const externalClients = await VetExternalClient.query()
      .where('veterinarian_id', vet.id)
      .orderBy('created_at', 'desc')

    return response.ok({
      success: true,
      data: externalClients.map((c) => ({
        id: c.id,
        email: c.email,
        firstName: c.firstName,
        lastName: c.lastName,
        phone: c.phone,
        notes: c.notes,
        inviteSentAt: c.inviteSentAt,
        createdAt: c.createdAt,
      })),
    })
  }

  /**
   * Delete an external client
   */
  /**
   * GET /vet/clients/external/:id — la fiche d'un client du cabinet.
   *
   * Elle n'existait que pour les clients inscrits sur l'application. Comme
   * celle-ci n'est pas publiée, tous les clients sont des fiches créées au
   * cabinet : aucune n'était donc consultable, et le dossier d'un client se
   * réduisait à une ligne dans une liste.
   */
  async showExternal({ params, response, auth }: HttpContext) {
    const vet = auth.user as Veterinarian

    const client = await VetExternalClient.query()
      .where('id', params.id)
      .where('veterinarian_id', vet.id)
      .first()

    if (!client) {
      return response.notFound({ success: false, message: 'Client non trouvé' })
    }

    const pets = await Pet.query()
      .where('external_client_id', client.id)
      .where('veterinarian_id', vet.id)
      .orderBy('name', 'asc')

    const invoices = await VetInvoice.query()
      .where('external_client_id', client.id)
      .where('veterinarian_id', vet.id)
      .orderBy('date', 'desc')

    // Ce qui a été encaissé sur chaque facture, en une requête pour toutes.
    const encaissements = await VetPayment.query()
      .where('veterinarian_id', vet.id)
      .whereIn(
        'invoice_id',
        invoices.map((i) => i.id)
      )
      .select('invoice_id')
      .sum('amount as total')
      .groupBy('invoice_id')

    const regle = new Map<number, number>()
    for (const l of encaissements) {
      regle.set(Number(l.invoiceId), Number((l as any).$extras.total ?? 0))
    }

    // Les avoirs et les factures qu'ils annulent ne sont dus par personne.
    const annulees = new Set(
      invoices.filter((i) => i.cancelsInvoiceId).map((i) => i.cancelsInvoiceId as number)
    )

    const vivantes = invoices.filter((i) => i.type === 'invoice' && !annulees.has(i.id))

    return response.ok({
      success: true,
      data: {
        id: client.id,
        email: client.email,
        firstName: client.firstName,
        lastName: client.lastName,
        phone: client.phone,
        notes: client.notes,
        createdAt: client.createdAt,
        pets: pets.map((p) => ({
          id: p.id,
          name: p.name,
          species: p.species,
          breed: p.breed,
          birthDate: p.birthDate,
          weight: p.weight,
          vetToken: p.vetToken,
        })),
        invoices: invoices.map((i) => ({
          id: i.id,
          number: i.number,
          type: i.type,
          date: i.date,
          dueDate: i.dueDate,
          total: Number(i.total),
          status: i.status,
          cancelled: annulees.has(i.id),
          paid: regle.get(i.id) ?? 0,
          remaining:
            i.type === 'credit_note' || annulees.has(i.id)
              ? 0
              : Math.round((Number(i.total) - (regle.get(i.id) ?? 0)) * 100) / 100,
        })),
        totals: {
          facture: Math.round(vivantes.reduce((s, i) => s + Number(i.total), 0) * 100) / 100,
          encaisse:
            Math.round(vivantes.reduce((s, i) => s + (regle.get(i.id) ?? 0), 0) * 100) / 100,
          resteDu:
            Math.round(
              vivantes.reduce(
                (s, i) => s + Math.max(0, Number(i.total) - (regle.get(i.id) ?? 0)),
                0
              ) * 100
            ) / 100,
        },
      },
    })
  }

  /**
   * PUT /vet/clients/external/:id — corriger les coordonnées.
   *
   * Consulter une fiche sans pouvoir y rectifier un numéro mal noté n'est
   * qu'une demi-fiche.
   */
  async updateExternal({ params, request, response, auth }: HttpContext) {
    const vet = auth.user as Veterinarian

    const client = await VetExternalClient.query()
      .where('id', params.id)
      .where('veterinarian_id', vet.id)
      .first()

    if (!client) {
      return response.notFound({ success: false, message: 'Client non trouvé' })
    }

    const { email, firstName, lastName, phone, notes } = request.only([
      'email',
      'firstName',
      'lastName',
      'phone',
      'notes',
    ])

    const nouvelEmail = String(email ?? '').trim().toLowerCase() || null

    // Même garde qu'à la création : deux fiches sur la même adresse rendraient
    // le rattachement des factures ambigu.
    if (nouvelEmail && nouvelEmail !== (client.email ?? '').toLowerCase()) {
      const doublon = await VetExternalClient.query()
        .where('veterinarian_id', vet.id)
        .whereRaw('lower(email) = ?', [nouvelEmail])
        .whereNot('id', client.id)
        .first()

      if (doublon) {
        return response.conflict({
          success: false,
          message: 'Un autre client porte déjà cette adresse email.',
        })
      }
    }

    if (email !== undefined) client.email = nouvelEmail
    if (firstName !== undefined) client.firstName = String(firstName).trim() || null
    if (lastName !== undefined) client.lastName = String(lastName).trim() || null
    if (phone !== undefined) client.phone = String(phone).trim() || null
    if (notes !== undefined) client.notes = String(notes).trim() || null

    if (!client.email && !client.firstName && !client.lastName) {
      return response.badRequest({
        success: false,
        message: 'Renseignez au moins un nom ou une adresse email.',
      })
    }

    await client.save()

    return response.ok({ success: true, message: 'Fiche mise à jour', data: { id: client.id } })
  }

  async deleteExternal({ params, response, auth }: HttpContext) {
    const vet = auth.user as Veterinarian

    const client = await VetExternalClient.query()
      .where('id', params.id)
      .where('veterinarian_id', vet.id)
      .first()

    if (!client) {
      return response.notFound({
        success: false,
        message: 'Client externe non trouvé',
      })
    }

    await client.delete()

    return response.ok({
      success: true,
      message: 'Client externe supprimé',
    })
  }

  /**
   * Get pending client requests (users who want to link with this vet)
   */
  async pending({ response, auth }: HttpContext) {
    const vet = auth.user as Veterinarian

    const pendingLinks = await UserVeterinarian.query()
      .where('veterinarian_id', vet.id)
      .where('status', 'pending')
      .where('initiated_by', 'user')
      .preload('user')
      .orderBy('created_at', 'desc')

    return response.ok({
      success: true,
      data: pendingLinks.map((link) => ({
        id: link.id,
        note: link.note,
        createdAt: link.createdAt,
        user: {
          id: link.user.id,
          email: link.user.email,
          firstName: link.user.firstName,
          lastName: link.user.lastName,
          phone: link.user.phone,
        },
      })),
    })
  }

  /**
   * Accept a client request
   */
  async accept({ params, response, auth }: HttpContext) {
    const vet = auth.user as Veterinarian

    const link = await UserVeterinarian.query()
      .where('id', params.id)
      .where('veterinarian_id', vet.id)
      .where('status', 'pending')
      .first()

    if (!link) {
      return response.notFound({
        success: false,
        message: 'Demande non trouvée',
      })
    }

    link.status = 'accepted'
    await link.save()

    await ensurePetsHaveVetToken(link.userId)

    return response.ok({
      success: true,
      message: 'Client accepté',
      data: link,
    })
  }

  /**
   * Reject a client request
   */
  async reject({ params, response, auth }: HttpContext) {
    const vet = auth.user as Veterinarian

    const link = await UserVeterinarian.query()
      .where('id', params.id)
      .where('veterinarian_id', vet.id)
      .where('status', 'pending')
      .first()

    if (!link) {
      return response.notFound({
        success: false,
        message: 'Demande non trouvée',
      })
    }

    link.status = 'rejected'
    await link.save()

    return response.ok({
      success: true,
      message: 'Demande rejetée',
    })
  }

  /**
   * Invite a client by email (vet initiates).
   * - If email exists in app → creates UserVeterinarian (pending, initiated_by=vet)
   * - If not → creates VetExternalClient + sends invitation email
   */
  /**
   * POST /vet/clients — crée une fiche client sans rien envoyer.
   *
   * La seule façon de créer un client passait par « Inviter », qui exigeait une
   * adresse et déclenchait un courriel. Un client de passage n'avait donc pas sa
   * place dans le logiciel. L'adresse est ici facultative : sans elle on ne peut
   * pas inviter plus tard, mais on peut tenir la fiche.
   */
  async store({ request, response, auth }: HttpContext) {
    const vet = auth.user as Veterinarian
    const { email, firstName, lastName, phone, notes } = request.only([
      'email',
      'firstName',
      'lastName',
      'phone',
      'notes',
    ])

    const cleanEmail = (email || '').trim().toLowerCase() || null

    if (!cleanEmail && !(firstName || '').trim() && !(lastName || '').trim()) {
      return response.badRequest({
        success: false,
        message: 'Renseignez au moins un nom ou une adresse email.',
      })
    }

    if (cleanEmail) {
      const existing = await VetExternalClient.query()
        .where('veterinarian_id', vet.id)
        .whereRaw('LOWER(email) = ?', [cleanEmail])
        .first()

      if (existing) {
        return response.conflict({
          success: false,
          message: 'Un client avec cet email existe déjà',
          data: { id: existing.id },
        })
      }
    }

    const client = await VetExternalClient.create({
      veterinarianId: vet.id,
      email: cleanEmail,
      firstName: firstName || null,
      lastName: lastName || null,
      phone: phone || null,
      notes: notes || null,
      // Aucun envoi : c'est toute la différence avec « Inviter ».
      inviteSentAt: null,
    })

    return response.created({
      success: true,
      message: 'Client créé',
      data: {
        id: client.id,
        email: client.email,
        firstName: client.firstName,
        lastName: client.lastName,
        phone: client.phone,
        inviteSentAt: client.inviteSentAt,
      },
    })
  }

  /**
   * POST /vet/clients/external/:id/invite — rattache une fiche existante.
   *
   * Si l'adresse correspond à un compte propriétaire, on crée le lien et la
   * fiche externe disparaît au profit du vrai dossier. Sinon on envoie
   * l'invitation à s'inscrire.
   */
  async inviteExternal({ params, response, auth }: HttpContext) {
    const vet = auth.user as Veterinarian

    const client = await VetExternalClient.query()
      .where('id', params.id)
      .where('veterinarian_id', vet.id)
      .first()

    if (!client) {
      return response.notFound({ success: false, message: 'Client non trouvé' })
    }

    if (!client.email) {
      return response.badRequest({
        success: false,
        message: 'Ce client n’a pas d’adresse email : ajoutez-en une pour pouvoir l’inviter.',
      })
    }

    const vetName = [vet.firstName, vet.lastName].filter(Boolean).join(' ') || vet.email
    const user = await User.findBy('email', client.email)

    if (user) {
      const existingLink = await UserVeterinarian.query()
        .where('user_id', user.id)
        .where('veterinarian_id', vet.id)
        .first()

      if (!existingLink) {
        await UserVeterinarian.create({
          userId: user.id,
          veterinarianId: vet.id,
          status: 'pending',
          initiatedBy: 'vet',
        })
      }

      // La fiche externe a fait son office : le vrai dossier la remplace.
      await client.delete()

      await mail.send(new VetClientAppInviteNotification(user.email, vetName, vet.clinicName))

      return response.ok({
        success: true,
        type: 'app',
        message: 'Ce client a déjà un compte : la demande de rattachement lui a été envoyée.',
      })
    }

    await mail.send(new VetClientInviteNotification(client.email, vetName, vet.clinicName))

    client.inviteSentAt = DateTime.now()
    await client.save()

    return response.ok({
      success: true,
      type: 'external',
      message: 'Invitation envoyée',
      data: { id: client.id, inviteSentAt: client.inviteSentAt },
    })
  }

  async invite({ request, response, auth }: HttpContext) {
    const vet = auth.user as Veterinarian
    const { email, note, firstName, lastName } = request.only([
      'email',
      'note',
      'firstName',
      'lastName',
    ])

    const user = await User.findBy('email', email)

    if (user) {
      // User exists in the app — create a UserVeterinarian link
      const existingLink = await UserVeterinarian.query()
        .where('user_id', user.id)
        .where('veterinarian_id', vet.id)
        .first()

      // Un lien existe déjà. Refuser sèchement laissait le praticien devant une
      // impasse : il veut inviter quelqu'un, le logiciel répond « ça existe »
      // et ne fait rien. Seuls deux cas méritent un refus — les autres
      // appellent un renvoi de l'invitation.
      if (existingLink) {
        if (existingLink.status === 'accepted') {
          return response.conflict({
            success: false,
            message: 'Ce client fait déjà partie de votre patientèle.',
            data: { status: existingLink.status },
          })
        }

        if (existingLink.status === 'rejected') {
          // On ne repasse pas par-dessus un refus : c'est la décision du client.
          return response.conflict({
            success: false,
            message: 'Ce client a décliné votre demande de rattachement.',
            data: { status: existingLink.status },
          })
        }

        // Demande en attente : on la renvoie, c'est ce qu'on attend d'un
        // second clic sur « inviter ».
        const vetNameForResend =
          [vet.firstName, vet.lastName].filter(Boolean).join(' ') || vet.email

        try {
          await mail.send(
            new VetClientAppInviteNotification(user.email, vetNameForResend, vet.clinicName)
          )
        } catch (error) {
          // Annoncer « renvoyée » quand rien n'est parti enverrait le praticien
          // attendre une réponse qui ne viendra pas.
          logger.error({ err: error, vetId: vet.id }, 'Échec du renvoi d’invitation à un utilisateur')
          return response.badGateway({
            success: false,
            message: "L'invitation n'a pas pu être envoyée. Réessayez dans un instant.",
          })
        }

        return response.ok({
          success: true,
          type: 'app',
          message: 'Demande de rattachement renvoyée à ce client.',
          data: existingLink,
        })
      }

      const link = await UserVeterinarian.create({
        userId: user.id,
        veterinarianId: vet.id,
        status: 'pending',
        initiatedBy: 'vet',
        note,
      })

      const vetName = [vet.firstName, vet.lastName].filter(Boolean).join(' ') || vet.email
      mail.send(new VetClientAppInviteNotification(user.email, vetName, vet.clinicName)).catch((err) => {
        console.error('Failed to send app invite email:', err)
      })

      return response.created({
        success: true,
        type: 'app',
        message: 'Invitation envoyée à un utilisateur Ficana',
        data: link,
      })
    }

    // User not found — create external client record
    const existingExternal = await VetExternalClient.query()
      .where('veterinarian_id', vet.id)
      .where('email', email)
      .first()

    // Fiche externe déjà créée — souvent parce que le praticien l'a saisie
    // lui-même avant d'y penser à l'invitation. On renvoie l'e-mail plutôt que
    // de l'envoyer chercher le bouton « réinviter » de la fiche.
    if (existingExternal) {
      const vetNameForResend =
        [vet.firstName, vet.lastName].filter(Boolean).join(' ') || vet.email

      try {
        await mail.send(new VetClientInviteNotification(email, vetNameForResend, vet.clinicName))
      } catch (error) {
        logger.error({ err: error, vetId: vet.id }, 'Échec du renvoi d’invitation à un client externe')
        return response.badGateway({
          success: false,
          message: "L'invitation n'a pas pu être envoyée. Réessayez dans un instant.",
        })
      }

      existingExternal.inviteSentAt = DateTime.now()
      await existingExternal.save()

      return response.ok({
        success: true,
        type: 'external',
        message: 'Invitation renvoyée à ce client.',
        data: {
          id: existingExternal.id,
          email: existingExternal.email,
          firstName: existingExternal.firstName,
          lastName: existingExternal.lastName,
          inviteSentAt: existingExternal.inviteSentAt,
        },
      })
    }

    const vetName = [vet.firstName, vet.lastName].filter(Boolean).join(' ') || vet.email

    const externalClient = await VetExternalClient.create({
      veterinarianId: vet.id,
      email,
      firstName: firstName || null,
      lastName: lastName || null,
      inviteSentAt: DateTime.now(),
    })

    await mail.send(new VetClientInviteNotification(email, vetName, vet.clinicName))

    return response.created({
      success: true,
      type: 'external',
      message: 'Client externe créé et invitation par email envoyée',
      data: {
        id: externalClient.id,
        email: externalClient.email,
        firstName: externalClient.firstName,
        lastName: externalClient.lastName,
        inviteSentAt: externalClient.inviteSentAt,
      },
    })
  }

  /**
   * Remove a client link
   */
  async remove({ params, response, auth }: HttpContext) {
    const vet = auth.user as Veterinarian

    const link = await UserVeterinarian.query()
      .where('id', params.id)
      .where('veterinarian_id', vet.id)
      .first()

    if (!link) {
      return response.notFound({
        success: false,
        message: 'Relation non trouvée',
      })
    }

    await link.delete()

    return response.ok({
      success: true,
      message: 'Client supprimé',
    })
  }

  /**
   * Get client details with all their pets
   */
  async show({ params, response, auth }: HttpContext) {
    const vet = auth.user as Veterinarian

    const link = await UserVeterinarian.query()
      .where('id', params.id)
      .where('veterinarian_id', vet.id)
      .where('status', 'accepted')
      .preload('user', (query) => {
        query.preload('pets', (petsQuery) => {
          petsQuery.preload('healthBook')
        })
      })
      .first()

    if (!link) {
      return response.notFound({
        success: false,
        message: 'Client non trouvé',
      })
    }

    return response.ok({
      success: true,
      data: {
        id: link.id,
        status: link.status,
        isPrimary: link.isPrimary,
        createdAt: link.createdAt,
        user: {
          id: link.user.id,
          email: link.user.email,
          firstName: link.user.firstName,
          lastName: link.user.lastName,
          phone: link.user.phone,
          avatarUrl: link.user.avatarUrl,
        },
        pets: link.user.pets.map((pet) => ({
          id: pet.id,
          name: pet.name,
          species: pet.species,
          breed: pet.breed,
          birthDate: pet.birthDate,
          weight: pet.weight,
          avatarUrl: pet.avatarUrl,
          vetToken: pet.vetToken,
          hasHealthBook: !!pet.healthBook,
        })),
      },
    })
  }

  /**
   * Search users by email or name (for inviting)
   */
  async searchUsers({ request, response }: HttpContext) {
    const { query } = request.only(['query'])

    if (!query || query.length < 3) {
      return response.badRequest({
        success: false,
        message: 'La recherche doit contenir au moins 3 caractères',
      })
    }

    const users = await User.query()
      .where('email', 'like', `%${query}%`)
      .orWhere('first_name', 'like', `%${query}%`)
      .orWhere('last_name', 'like', `%${query}%`)
      .limit(10)

    return response.ok({
      success: true,
      data: users.map((user) => ({
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
      })),
    })
  }
}
