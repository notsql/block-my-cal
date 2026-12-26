import { messageParts } from "./message-parts";

// The organiser's message to guests: plain text, with its web links made real.
export const FormMessage = ({ message }: { message: string }) => {
  if (message === "") {
    return null;
  }

  return (
    <p className="max-w-prose wrap-break-word whitespace-pre-line">
      {messageParts(message).map(({ isLink, start, text }) =>
        isLink ? (
          <a
            className="underline underline-offset-4 hover:decoration-2"
            href={text}
            key={start}
            rel="noopener noreferrer nofollow"
            target="_blank"
          >
            {text}
          </a>
        ) : (
          text
        )
      )}
    </p>
  );
};
