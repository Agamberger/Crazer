/** Sections of the outing hub, each opened as a full-page panel. */
export type HubSection = 'when' | 'who' | 'what';

/** Result of the last action of a panel, shown inside it (a toast would be hidden by the modal). */
export interface PanelFeedback {
  tone: 'success' | 'error';
  message: string;
}
