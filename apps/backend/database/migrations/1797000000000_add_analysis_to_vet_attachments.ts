import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'vet_attachments'

  async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.string('analysis_status', 20).nullable()
      table.text('analysis_result').nullable()
      table.timestamp('analyzed_at').nullable()
    })
  }

  async down() {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropColumn('analysis_status')
      table.dropColumn('analysis_result')
      table.dropColumn('analyzed_at')
    })
  }
}
