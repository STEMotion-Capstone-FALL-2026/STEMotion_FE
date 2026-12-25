import { fireEvent, screen } from '@testing-library/react';

const open = '[data-popover="open"]';

/** The values a ui/Select offers, read by opening and closing its list. */
export const optionsOf = (trigger: HTMLElement): string[] => {
  fireEvent.click(trigger);
  const values = Array.from(document.querySelectorAll(`${open} [role="option"]`)).map((option) => option.getAttribute('data-value') ?? '');
  fireEvent.click(trigger);
  return values;
};

/** Chooses an option of a ui/Select the way a person does: open the list, click the entry. */
export const choose = (trigger: HTMLElement, value: string): void => {
  fireEvent.click(trigger);
  const option = Array.from(document.querySelectorAll(`${open} [role="option"]`)).find((entry) => entry.getAttribute('data-value') === value);
  if (!option) throw new Error(`The list has no option "${value}".`);
  fireEvent.click(option);
};

/** Opens a ui/Menu by its button's name and clicks one entry. */
export const chooseMenu = (menu: string | RegExp, entry: string | RegExp): void => {
  fireEvent.click(screen.getByRole('button', { name: menu }));
  fireEvent.click(screen.getByRole('menuitem', { name: entry }));
};

/** Presses the named button of the app's confirmation box, which opens a moment after the click that asks for it. */
export const answerConfirm = async (name: string | RegExp): Promise<void> => {
  const buttons = await screen.findAllByRole('button', { name });
  fireEvent.click(buttons[buttons.length - 1]);
};
