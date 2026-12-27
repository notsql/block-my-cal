import { z } from "zod";

// A form as Microsoft sends it to the people who fill it in. Any field may be null or absent,
// and what notcal has no use for is dropped.
const text = z.string().catch("");
const flag = z.boolean().catch(false);
const number = z.number().catch(0);
const idSchema = z.string().nullable().catch(null);

const infoSchema = z.object({
  AllowOtherAnswer: flag,
  Choices: z.array(z.object({ Description: text })).catch([]),
  ChoiceType: number,
  LeftDescription: text,
  Length: number,
  Multiline: flag,
  RightDescription: text,
});

// A question's settings are JSON inside the JSON, and may be broken.
const readInfo = (info: string): z.infer<typeof infoSchema> => {
  try {
    return infoSchema.parse(JSON.parse(info));
  } catch {
    return infoSchema.parse({});
  }
};

const questionSchema = z.object({
  choices: z.array(z.object({ displayText: text, order: number })).catch([]),
  groupId: idSchema,
  id: idSchema,
  order: number,
  questionInfo: text.transform(readInfo),
  required: flag,
  subtitle: text,
  title: text,
  type: text,
});

export const microsoftFormSchema = z.object({
  description: text,
  // Sections, which share the questions' order.
  descriptiveQuestions: z.array(questionSchema).catch([]),
  questions: z.array(questionSchema),
  title: z.string().nullable(),
});

export type MicrosoftQuestion = z.infer<typeof questionSchema>;
