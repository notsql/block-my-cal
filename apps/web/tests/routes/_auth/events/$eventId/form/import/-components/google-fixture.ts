// A form as Google's Forms API sends it, which leaves out false, zero and empty fields.
export const googleForm = (items?: object[], info: object = {}) => ({
  formId: "form-1",
  info: { title: "Club sign-up", documentTitle: "Sign-up (copy)", ...info },
  ...(items === undefined ? {} : { items }),
});

export const googleQuestion = (
  title: string | undefined,
  question: object,
  item: object = {}
) => ({
  itemId: "1a2b3c4d",
  ...(title === undefined ? {} : { title }),
  questionItem: { question: { questionId: "5e6f7a8b", ...question } },
  ...item,
});

export const googleChoice = (
  type: "CHECKBOX" | "DROP_DOWN" | "RADIO",
  options: object[]
) => ({ choiceQuestion: { type, options } });

export const values = (...options: string[]) =>
  options.map((value) => ({ value }));
