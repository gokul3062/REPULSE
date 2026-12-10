export interface StepLog {
  user_id: string
  log_date: string
  steps: number
  source: 'manual' | 'shortcut' | 'healthkit' | 'health_connect'
}
