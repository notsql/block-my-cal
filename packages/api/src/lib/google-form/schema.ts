import { z } from "zod";

// A public form's data: lists read by position, where any place may be null, missing or odd.
const text = z.string().catch("");
const list = z.array(z.unknown()).catch([]);

const optionSchema = list.transform(([label, , , , isOther]) => ({
  isOther: isOther === 1,
  label: text.parse(label),
}));

const entrySchema = list.transform((entry) => {
  const [, choices, required, labels, validation] = entry;
  const options = z.array(optionSchema).catch([]).parse(choices);

  return {
    labels: z.array(text).catch([]).parse(labels),
    // Whether guests can give an answer of their own.
    offersOther: options.some(({ isOther }) => isOther),
    options: options
      .filter(({ isOther }) => !isOther)
      .map(({ label }) => label),
    required: required === 1,
    // Only a grid's row says so.
    takesSeveral: list.parse(entry[11])[0] === 1,
    validation: z.array(list).catch([]).parse(validation),
  };
});

const itemSchema = list.transform(([, title, description, type, entries]) => ({
  description: text.parse(description),
  entries: z.array(entrySchema).catch([]).parse(entries),
  title: text.parse(title),
  type: z.number().nullable().catch(null).parse(type),
}));

const placesSchema = z.array(z.unknown());
const itemsSchema = z.array(itemSchema).nullish();

// Throws when the data isn't a form.
export const parseGoogleForm = (data: unknown) => {
  const places = placesSchema.parse(data);
  const form = placesSchema.parse(places[1]);

  return {
    description: text.parse(form[0]),
    documentTitle: text.parse(places[3]),
    items: itemsSchema.parse(form[1]) ?? [],
    title: text.parse(form[8]),
  };
};

export const NO_ENTRY = entrySchema.parse([]);

export type GoogleEntry = z.infer<typeof entrySchema>;
export type GoogleItem = z.infer<typeof itemSchema>;
