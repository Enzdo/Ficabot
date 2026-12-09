import { DateTime } from 'luxon'
import { BaseModel, column, belongsTo } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import User from '#models/user'
import Pet from '#models/pet'
import Veterinarian from '#models/veterinarian'

export default class VetAppointment extends BaseModel {
  @column({ isPrimary: true })
  declare id: number

  @column()
  declare userId: number

  @column()
  declare petId: number

  @column()
  declare veterinarianId: number | null

  @column()
  declare title: string

  @column()
  declare description: string | null

  @column()
  declare vetName: string | null

  @column()
  declare vetAddress: string | null

  @column()
  declare vetPhone: string | null

  @column({ columnName: 'date' })
  declare appointmentDate: string

  @column()
  declare appointmentTime: string | null

  @column()
  declare startTime: string | null

  @column()
  declare endTime: string | null

  @column()
  declare duration: number | null

  @column()
  declare type: string | null

  @column()
  declare reason: string | null

  @column()
  declare status: 'scheduled' | 'pending' | 'confirmed' | 'in_progress' | 'completed' | 'cancelled' | 'no_show'

  @column()
  declare notes: string | null

  @column.dateTime({ autoCreate: true })
  declare createdAt: DateTime

  @column.dateTime({ autoCreate: true, autoUpdate: true })
  declare updatedAt: DateTime

  @belongsTo(() => User)
  declare user: BelongsTo<typeof User>

  @belongsTo(() => Pet)
  declare pet: BelongsTo<typeof Pet>

  @belongsTo(() => Veterinarian)
  declare veterinarian: BelongsTo<typeof Veterinarian>
}
