import type { HttpContext } from '@adonisjs/core/http'
import Veterinarian from '#models/veterinarian'
import VetInventoryItem from '#models/vet_inventory_item'
import VetInventoryMovement from '#models/vet_inventory_movement'
import VetHospitalization from '#models/vet_hospitalization'

export default class VetInventoryController {
  async index({ response, auth, request }: HttpContext) {
    const vet = auth.user as Veterinarian
    const { category, search, lowStock } = request.qs()

    let query = VetInventoryItem.query()
      .where('veterinarian_id', vet.id)
      .where('is_active', true)
      .orderBy('name', 'asc')

    if (category) query = query.where('category', category)
    if (search) query = query.where('name', 'ILIKE', `%${search}%`)
    if (lowStock === 'true') query = query.whereRaw('quantity <= min_stock')

    const items = await query

    return response.ok({
      success: true,
      data: items.map((i) => ({
        id: i.id,
        name: i.name,
        category: i.category,
        sku: i.sku,
        quantity: i.quantity,
        unit: i.unit,
        minStock: i.minStock,
        price: Number(i.price),
        vatRate: i.vatRate === null || i.vatRate === undefined ? null : Number(i.vatRate),
        supplier: i.supplier,
        expiryDate: i.expiryDate,
        notes: i.notes,
        isLowStock: i.quantity <= i.minStock,
      })),
    })
  }

  async stats({ response, auth }: HttpContext) {
    const vet = auth.user as Veterinarian

    const items = await VetInventoryItem.query()
      .where('veterinarian_id', vet.id)
      .where('is_active', true)

    const totalItems = items.length
    const lowStockCount = items.filter((i) => i.quantity <= i.minStock).length
    const totalValue = items.reduce((sum, i) => sum + i.quantity * Number(i.price), 0)
    const todayStr = new Date().toISOString().slice(0, 10)
    const expiredCount = items.filter(
      (i) => i.expiryDate && String(i.expiryDate).slice(0, 10) < todayStr
    ).length

    return response.ok({
      success: true,
      data: { totalItems, lowStockCount, totalValue, expiredCount },
    })
  }

  async store({ request, response, auth }: HttpContext) {
    const vet = auth.user as Veterinarian
    const data = request.only([
      'name',
      'category',
      'sku',
      'quantity',
      'unit',
      'minStock',
      'price',
      'vatRate',
      'supplier',
      'expiryDate',
      'notes',
    ])

    const name = typeof data.name === 'string' ? data.name.trim() : ''
    const quantity = Number(data.quantity ?? 0)
    const minStock = Number(data.minStock ?? 0)
    const price = Number(data.price ?? 0)
    const vatRate =
      data.vatRate === '' || data.vatRate === null || data.vatRate === undefined
        ? null
        : Number(data.vatRate)

    if (!name) {
      return response.badRequest({ success: false, message: "Le nom de l'article est requis" })
    }
    if (!Number.isFinite(quantity) || quantity < 0 || !Number.isFinite(minStock) || minStock < 0) {
      return response.badRequest({ success: false, message: 'Quantité ou seuil minimum invalide' })
    }
    if (!Number.isFinite(price) || price < 0) {
      return response.badRequest({ success: false, message: 'Prix invalide' })
    }
    if (vatRate !== null && (!Number.isFinite(vatRate) || vatRate < 0 || vatRate > 100)) {
      return response.badRequest({ success: false, message: 'Taux de TVA invalide' })
    }

    const item = await VetInventoryItem.create({
      veterinarianId: vet.id,
      ...data,
      name,
      quantity,
      minStock,
      price,
      vatRate,
      isActive: true,
    })

    if (quantity > 0) {
      await VetInventoryMovement.create({
        itemId: item.id,
        type: 'in',
        quantity,
        reason: 'Stock initial',
      })
    }

    return response.created({
      success: true,
      data: {
        id: item.id,
        name: item.name,
        category: item.category,
        quantity: item.quantity,
        unit: item.unit,
        minStock: item.minStock,
        price: Number(item.price),
        vatRate: item.vatRate === null || item.vatRate === undefined ? null : Number(item.vatRate),
        supplier: item.supplier,
        isLowStock: item.quantity <= item.minStock,
      },
    })
  }

  async update({ params, request, response, auth }: HttpContext) {
    const vet = auth.user as Veterinarian
    const item = await VetInventoryItem.query()
      .where('id', params.id)
      .where('veterinarian_id', vet.id)
      .first()

    if (!item) {
      return response.notFound({ success: false, message: 'Article non trouvé' })
    }

    const data = request.only([
      'name',
      'category',
      'sku',
      'unit',
      'quantity',
      'minStock',
      'price',
      'vatRate',
      'supplier',
      'expiryDate',
      'notes',
    ])

    // `quantity` était absent de cette liste alors que le formulaire l'expose en
    // champ requis : la correction de stock partait à la poubelle sans un mot.
    // Elle est désormais reprise, et tracée — dans un stock, aucune variation ne
    // doit être invisible dans l'historique.
    const previousQuantity = item.quantity
    const nextQuantity = data.quantity === undefined ? previousQuantity : Number(data.quantity)

    item.merge(data)
    await item.save()

    if (Number.isFinite(nextQuantity) && nextQuantity !== previousQuantity) {
      await VetInventoryMovement.create({
        itemId: item.id,
        type: 'adjustment',
        quantity: nextQuantity,
        reason: 'Correction manuelle depuis la fiche article',
      })
    }

    return response.ok({ success: true, data: item })
  }

  async addMovement({ params, request, response, auth }: HttpContext) {
    const vet = auth.user as Veterinarian
    const item = await VetInventoryItem.query()
      .where('id', params.id)
      .where('veterinarian_id', vet.id)
      .first()

    if (!item) {
      return response.notFound({ success: false, message: 'Article non trouvé' })
    }

    const { type, quantity: rawQty, reason, notes, hospitalizationId } = request.only([
      'type',
      'quantity',
      'reason',
      'notes',
      'hospitalizationId',
    ])

    const validTypes = ['in', 'out', 'adjustment'] as const
    if (!validTypes.includes(type)) {
      return response.badRequest({ success: false, message: 'Type de mouvement invalide' })
    }

    const quantity = Number(rawQty)
    if (!Number.isFinite(quantity) || (type === 'adjustment' ? quantity < 0 : quantity <= 0)) {
      return response.badRequest({ success: false, message: 'Quantité invalide' })
    }

    if (type === 'out' && item.quantity < quantity) {
      return response.badRequest({ success: false, message: 'Stock insuffisant' })
    }

    // Le séjour vient du client : on vérifie qu'il est bien du praticien. Sans
    // cela, une sortie pouvait être rattachée à l'hospitalisation d'un confrère,
    // qui aurait alors vu le nom et le prix de cet article remonter sur sa
    // propre facture de sortie.
    let stayId: number | null = null
    if (hospitalizationId) {
      const stay = await VetHospitalization.query()
        .where('id', hospitalizationId)
        .where('veterinarian_id', vet.id)
        .first()

      if (!stay) {
        return response.badRequest({
          success: false,
          message: 'Hospitalisation inconnue',
        })
      }
      stayId = stay.id
    }

    await VetInventoryMovement.create({
      itemId: item.id,
      type,
      quantity,
      reason,
      notes,
      // Rattaché au séjour, le mouvement pourra être repris sur la facture de
      // sortie au lieu d'être refacturé de mémoire.
      hospitalizationId: stayId,
    })

    if (type === 'in') {
      item.quantity += quantity
    } else if (type === 'out') {
      item.quantity -= quantity
    } else {
      item.quantity = quantity
    }
    await item.save()

    // L'article entier, et non le seul triplet {id, quantity, isLowStock} : la
    // page réinjectait cette réponse partielle dans la fiche ouverte, qui
    // perdait alors nom, prix, fournisseur et péremption sous les yeux de
    // l'utilisateur.
    return response.ok({
      success: true,
      data: { ...item.serialize(), isLowStock: item.quantity <= item.minStock },
    })
  }

  async movements({ params, response, auth }: HttpContext) {
    const vet = auth.user as Veterinarian
    const item = await VetInventoryItem.query()
      .where('id', params.id)
      .where('veterinarian_id', vet.id)
      .first()

    if (!item) {
      return response.notFound({ success: false, message: 'Article non trouvé' })
    }

    const movements = await VetInventoryMovement.query()
      .where('item_id', item.id)
      .orderBy('created_at', 'desc')
      .limit(50)

    return response.ok({ success: true, data: movements })
  }

  async destroy({ params, response, auth }: HttpContext) {
    const vet = auth.user as Veterinarian
    const item = await VetInventoryItem.query()
      .where('id', params.id)
      .where('veterinarian_id', vet.id)
      .first()

    if (!item) {
      return response.notFound({ success: false, message: 'Article non trouvé' })
    }

    item.isActive = false
    await item.save()
    return response.ok({ success: true, message: 'Article supprimé' })
  }
}
