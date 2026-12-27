import { z } from "zod";

// A form as Google's Forms API sends it, which leaves out false, zero and empty fields. What
// notcal has no use for is dropped, and a kind it doesn't know leaves none of the known ones.
const kindSchema = z.object({}).optional();

const choiceSchema = z.object({
  type: z.string().optional(),
  options: z
    .array(
      z.object({
        value: z.string().default(""),
        isOther: z.boolean().default(false),
      })
    )
    .default([]),
});

const questionSchema = z.object({
  required: z.boolean().default(false),
  choiceQuestion: choiceSchema.optional(),
  textQuestion: z.object({ paragraph: z.boolean().default(false) }).optional(),
  scaleQuestion: z
    .object({
      low: z.int().default(0),
      high: z.int().default(0),
      lowLabel: z.string().default(""),
      highLabel: z.string().default(""),
    })
    .optional(),
  ratingQuestion: z.object({ ratingScaleLevel: z.int().default(0) }).optional(),
  dateQuestion: kindSchema,
  timeQuestion: kindSchema,
  fileUploadQuestion: kindSchema,
});

const gridSchema = z.object({
  questions: z
    .array(
      z.object({
        required: z.boolean().default(false),
        rowQuestion: z.object({ title: z.string().default("") }).optional(),
      })
    )
    .default([]),
  grid: z.object({ columns: choiceSchema }).optional(),
});

const itemSchema = z.object({
  title: z.string().default(""),
  description: z.string().default(""),
  questionItem: z.object({ question: questionSchema.optional() }).optional(),
  questionGroupItem: gridSchema.optional(),
  pageBreakItem: kindSchema,
  textItem: kindSchema,
  imageItem: kindSchema,
  videoItem: kindSchema,
});

export const googleFormSchema = z.object({
  formId: z.string(),
  info: z
    .object({
      title: z.string().default(""),
      documentTitle: z.string().default(""),
      description: z.string().default(""),
    })
    .optional(),
  items: z.array(itemSchema).default([]),
});

export type GoogleChoice = z.infer<typeof choiceSchema>;
export type GoogleGrid = z.infer<typeof gridSchema>;
export type GoogleItem = z.infer<typeof itemSchema>;
export type GoogleQuestion = z.infer<typeof questionSchema>;
