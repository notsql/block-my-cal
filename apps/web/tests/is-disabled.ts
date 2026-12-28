// Whether a control is shown but out of reach, natively or as our switches say it.
export const isDisabled = (control: HTMLElement): boolean =>
  control.matches(":disabled, [aria-disabled='true']");
