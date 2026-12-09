import type { HttpContext } from '@adonisjs/core/http'
import VetAppointment from '#models/vet_appointment'
import UserVeterinarian from '#models/user_veterinarian'
import Pet from '#models/pet'
import vine from '@vinejs/vine'

const createAppointmentValidator = vine.compile(
  vine.object({
    petId: vine.number(),
    veterinarianId: vine.number().optional(),
    title: vine.string().trim().minLength(1),
    description: vine.string().trim().optional(),
    vetName: vine.string().trim().optional(),
    vetAddress: vine.string().trim().optional(),
    vetPhone: vine.string().trim().optional(),
    appointmentDate: vine.string(),
    appointmentTime: vine.string().optional(),
    notes: vine.string().trim().optional(),
  })
)

function parseDateAndTime(rawDate: string, rawTime?: string): { date: string; startTime: string; endTime: string } {
  let datePart = rawDate.slice(0, 10)
  let hh = 9
  let mm = 0

  if (rawTime && /^\d{1,2}:\d{2}/.test(rawTime)) {
    const [h, m] = rawTime.split(':').map(Number)
    hh = h
    mm = m
  } else if (rawDate.includes('T') || rawDate.includes(' ')) {
    const d = new Date(rawDate)
    if (!Number.isNaN(d.getTime())) {
      datePart = d.toISOString().slice(0, 10)
      hh = d.getHours()
      mm = d.getMinutes()
    }
  }

  const pad = (n: number) => String(n).padStart(2, '0')
  const startTime = `${pad(hh)}:${pad(mm)}`
  const totalEndMin = hh * 60 + mm + 30
  const endH = Math.floor(totalEndMin / 60) % 24
  const endM = totalEndMin % 60
  const endTime = `${pad(endH)}:${pad(endM)}`

  return { date: datePart, startTime, endTime }
}

function serializeUserAppointment(appt: VetAppointment) {
  const json = appt.serialize()
  const vet = appt.veterinarian
  const vetDisplay = vet
    ? vet.clinicName || `Dr. ${[vet.firstName, vet.lastName].filter(Boolean).join(' ')}`.trim()
    : null

  // Combine date + startTime en ISO si la date ne contient pas encore d'heure (RDV créé côté cabinet)
  const rawDate = json.appointmentDate as unknown
  let appointmentDate =
    rawDate instanceof Date
      ? rawDate.toISOString()
      : rawDate != null
        ? String(rawDate)
        : ''
  const timeStr = (json.startTime || json.appointmentTime) as string | null
  if (appointmentDate && timeStr && /^\d{2}:\d{2}/.test(timeStr)) {
    const dateOnly = appointmentDate.slice(0, 10)
    if (!appointmentDate.includes('T') || appointmentDate.includes('T00:00:00')) {
      appointmentDate = `${dateOnly}T${timeStr.slice(0, 5)}:00`
    }
  }

  return {
    ...json,
    appointmentDate,
    vetName: json.vetName || vetDisplay,
    vetAddress: json.vetAddress || vet?.address || null,
    vetPhone: json.vetPhone || vet?.phone || null,
    isClinicAppointment: Boolean(json.veterinarianId),
  }
}

export default class VetAppointmentsController {
  async index({ auth, request, response }: HttpContext) {
    const user = auth.user!
    const petId = request.input('petId')
    const status = request.input('status')

    let query = VetAppointment.query().where('userId', user.id)

    if (petId) {
      query = query.where('petId', petId)
    }

    if (status) {
      query = query.where('status', status)
    }

    const appointments = await query
      .orderBy('date', 'desc')
      .preload('pet')
      .preload('veterinarian')

    return response.ok({
      success: true,
      data: appointments.map(serializeUserAppointment),
    })
  }

  async store({ auth, request, response }: HttpContext) {
    const user = auth.user!
    const data = await request.validateUsing(createAppointmentValidator)

    const pet = await Pet.query().where('id', data.petId).where('userId', user.id).first()
    if (!pet) {
      return response.notFound({ success: false, message: 'Animal non trouvé' })
    }

    const { date, startTime, endTime } = parseDateAndTime(data.appointmentDate, data.appointmentTime)

    let linkedVet = null
    if (data.veterinarianId) {
      const link = await UserVeterinarian.query()
        .where('user_id', user.id)
        .where('veterinarian_id', data.veterinarianId)
        .where('status', 'accepted')
        .preload('veterinarian')
        .first()

      if (!link) {
        return response.forbidden({
          success: false,
          message: "Vous devez d'abord être relié à ce vétérinaire pour demander un rendez-vous.",
        })
      }
      linkedVet = link.veterinarian
    }

    const vetDisplay = linkedVet
      ? linkedVet.clinicName || `Dr. ${[linkedVet.firstName, linkedVet.lastName].filter(Boolean).join(' ')}`.trim()
      : data.vetName || null

    const appointment = await VetAppointment.create({
      userId: user.id,
      petId: pet.id,
      veterinarianId: linkedVet ? linkedVet.id : null,
      title: data.title,
      reason: data.title,
      description: data.description ?? null,
      vetName: vetDisplay,
      vetAddress: linkedVet?.address || data.vetAddress || null,
      vetPhone: linkedVet?.phone || data.vetPhone || null,
      appointmentDate: linkedVet ? date : data.appointmentDate,
      appointmentTime: startTime,
      startTime,
      endTime,
      duration: 30,
      type: 'consultation',
      status: linkedVet ? 'pending' : 'scheduled',
      notes: data.notes ?? null,
    })

    await appointment.load('pet')
    if (linkedVet) await appointment.load('veterinarian')

    return response.created({
      success: true,
      data: serializeUserAppointment(appointment),
    })
  }

  async show({ auth, params, response }: HttpContext) {
    const user = auth.user!
    const appointment = await VetAppointment.query()
      .where('id', params.id)
      .where('userId', user.id)
      .preload('pet')
      .first()

    if (!appointment) {
      return response.notFound({ success: false, message: 'RDV non trouvé' })
    }

    return response.ok({ success: true, data: appointment })
  }

  async update({ auth, params, request, response }: HttpContext) {
    const user = auth.user!
    const appointment = await VetAppointment.query()
      .where('id', params.id)
      .where('userId', user.id)
      .first()

    if (!appointment) {
      return response.notFound({ success: false, message: 'RDV non trouvé' })
    }

    const data = request.only([
      'title',
      'description',
      'vetName',
      'vetAddress',
      'vetPhone',
      'appointmentDate',
      'appointmentTime',
      'status',
      'notes',
    ])

    appointment.merge(data)
    await appointment.save()

    return response.ok({ success: true, data: appointment })
  }

  async destroy({ auth, params, response }: HttpContext) {
    const user = auth.user!
    const appointment = await VetAppointment.query()
      .where('id', params.id)
      .where('userId', user.id)
      .first()

    if (!appointment) {
      return response.notFound({ success: false, message: 'RDV non trouvé' })
    }

    await appointment.delete()
    return response.ok({ success: true, message: 'RDV supprimé' })
  }
}
