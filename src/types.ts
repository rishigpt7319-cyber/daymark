// Data contract between the page and the backend (Apps Script read endpoint).
// Money is always integer paise.
export interface ApiTransaction {
  id: string;
  merchant: string; // payee text from the bank message
  label: string; // Cigarette | Petrol | Snacks | Household expense | Other | Unlabelled
  at: string; // ISO timestamp
  amount_paise: number; // debits only, positive
}

export interface ApiSummary {
  demo?: boolean; // true when this is made-up sample data (no PIN entered)
  date: string; // YYYY-MM-DD, India time
  limit_paise: number; // daily limit
  balance_paise: number | null; // null when not known
  cycle_end: string; // YYYY-MM-DD
  transactions: ApiTransaction[]; // today's debits, newest first
  history?: ApiTransaction[]; // last 30 days including today, newest first (older backends omit it)
}
