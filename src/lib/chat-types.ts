// What the booking chat sends to the browser.

export interface ChatProposal {
  id: string;
  lines: { label: string; value: string }[];
  total: number;
  deposit: number;
  paymentsEnabled: boolean;
  /** Prefills for the sign-up form. */
  contact: { name: string; email: string; phone: string };
}

export type ChatItem =
  | { type: 'user'; text: string }
  | { type: 'assistant'; text: string }
  | { type: 'proposal'; proposal: ChatProposal }
  | { type: 'booked'; ref: string; total: number; deposit: number; checkoutUrl: string | null }
  | { type: 'pay'; ref: string; amount: number; checkoutUrl: string };

export type ChatEvent =
  | { t: 'delta'; text: string }
  | { t: 'item'; item: ChatItem }
  /** Details the customer typed, to pre-fill the buttons and form. */
  | { t: 'fill'; values: Record<string, unknown> }
  | { t: 'error'; message: string };

export interface ChatState {
  /** Typed questions are answered only when an AI key is set; the buttons always work. */
  ai: boolean;
  signedIn: boolean;
  items: ChatItem[];
  /** The visitor's thumbs up (true) or down (false), if given. */
  rating: boolean | null;
}
