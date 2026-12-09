import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'vet_dictations'

  async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.string('mode', 20).notNullable().defaultTo('dictation')
      table.timestamp('client_consent_at').nullable()
    })
  }

  async down() {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropColumn('mode')
      table.dropColumn('client_consent_at')
    })
  }
}
